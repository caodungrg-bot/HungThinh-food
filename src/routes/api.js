'use strict';
const express = require('express');
const db = require('../db');
const { isISODate } = require('../util');
const { ordersWorkbook } = require('../excel');

const router = express.Router();

router.get('/prices', (req, res) => {
  const date = isISODate(req.query.date) ? db.latestPriceDate(req.query.date) : db.latestPriceDate();
  res.set('Cache-Control', 'public, max-age=300');
  res.json({
    date,
    updated_at: date ? db.lastUpdatedAt(date) : null,
    items: db.board(date).map((r) => ({
      code: r.code, slug: r.slug, name: r.name, category: r.category_name, unit: r.unit, origin: r.origin,
      wholesale: r.wholesale, retail: r.retail, previous: r.prev, change: r.change,
    })),
  });
});

router.get('/products/:slug/history', (req, res) => {
  const p = db.productBySlug(req.params.slug);
  if (!p || !p.active) return res.status(404).json({ error: 'Không tìm thấy mặt hàng' });
  const days = Math.min(365, Math.max(7, parseInt(req.query.days, 10) || 90));
  res.set('Cache-Control', 'public, max-age=300');
  res.json({ product: { name: p.name, unit: p.unit }, history: db.history(p.id, days) });
});

// ---------- Khách đặt hàng từ giỏ hàng ----------
const hits = new Map(); // ip -> {n, t}: tối đa 10 đơn / 10 phút / IP
const clean = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

router.post('/don-hang', (req, res) => {
  const b = req.body || {};
  if (b.website) return res.json({ ok: true, code: 'DH' }); // bẫy spam
  const now = Date.now();
  const h = hits.get(req.ip) || { n: 0, t: now };
  if (now - h.t > 10 * 60 * 1000) { h.n = 0; h.t = now; }
  if (h.n >= 10) return res.status(429).json({ error: 'Bạn đã gửi nhiều đơn liên tiếp. Hãy nhắn Zalo hoặc gọi điện để đặt thêm.' });

  const name = clean(b.name, 120);
  const phone = clean(b.phone, 30);
  const digits = phone.replace(/\D/g, '');
  if (!name || digits.length < 9 || digits.length > 12) return res.status(400).json({ error: 'Hãy nhập họ tên và số điện thoại (9–12 chữ số).' });

  const board = new Map(db.board().map((r) => [r.slug, r]));
  const items = [];
  for (const it of [].concat(b.items || []).slice(0, 200)) {
    const p = board.get(String(it && it.slug));
    const qty = Math.round(Number(String(it && it.qty).replace(',', '.')) * 100) / 100;
    if (!p || !Number.isFinite(qty) || qty <= 0 || qty > 100000) continue;
    const prev = items.find((x) => x.code === p.code);
    if (prev) { prev.qty = Math.round((prev.qty + qty) * 100) / 100; continue; }
    items.push({ code: p.code, slug: p.slug, name: p.name, unit: p.unit, qty, price: p.wholesale || null });
  }
  if (!items.length) return res.status(400).json({ error: 'Giỏ hàng đang trống hoặc số lượng chưa hợp lệ.' });

  h.n++; hits.set(req.ip, h);
  const o = db.createOrder({ name, phone, address: clean(b.address, 300), note: clean(b.note, 1000), items });
  res.json({ ok: true, code: o.code, total: o.total, items, excel: `/api/don-hang/${o.code}/excel?k=${o.token}` });
});

// File Excel của một đơn: khách tải về để gửi qua Zalo (cần mã bí mật k của đơn)
router.get('/don-hang/:code/excel', async (req, res, next) => {
  try {
    const o = db.orderByCode(String(req.params.code));
    const k = String(req.query.k || '');
    if (!o || !o.token || k.length !== o.token.length || !require('node:crypto').timingSafeEqual(Buffer.from(k), Buffer.from(o.token))) {
      return res.status(404).json({ error: 'Không tìm thấy đơn hàng.' });
    }
    const wb = ordersWorkbook([o], res.locals.site, o.code);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="Don-hang-${o.code}.xlsx"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Robots-Tag', 'noindex');
    await wb.xlsx.write(res); res.end();
  } catch (e) { next(e); }
});

module.exports = router;
