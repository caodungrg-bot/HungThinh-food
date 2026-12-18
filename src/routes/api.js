'use strict';
const express = require('express');
const db = require('../db');
const { isISODate, fmtMoney, shipInfo } = require('../util');
const zalobot = require('../zalobot');

// Nội dung tin nhắn đơn hàng gửi tới Zalo của chủ cửa hàng
function orderMessage(o, base) {
  const q = (n) => String(Math.round(n * 100) / 100).replace('.', ',');
  const lines = [`🛒 ĐƠN HÀNG MỚI ${o.code}`, `Khách: ${o.name} - ${o.phone}`];
  if (o.address) lines.push(`Giao đến: ${o.address}`);
  lines.push('');
  o.items.forEach((it, i) => {
    lines.push(`${i + 1}. ${it.name}: ${q(it.qty)} ${it.unit}` + (it.price ? ` x ${fmtMoney(it.price)} đ = ${fmtMoney(Math.round(it.price * it.qty))} đ` : ' (giá liên hệ)'));
  });
  lines.push('', `Tạm tính: ${fmtMoney(o.total)} đ`);
  const s = shipInfo(o.items, db.getSettings());
  if (s.kg) lines.push(`Tổng khối lượng: ${q(s.kg)} kg`);
  lines.push(s.free ? `Vận chuyển: MIỄN PHÍ (đơn từ ${q(s.min)} kg)` : `Vận chuyển: báo phí khi xác nhận (đơn dưới ${q(s.min)} kg)`);
  if (o.note) lines.push(`Ghi chú: ${o.note}`);
  if (base) lines.push('', `Xem và tải Excel: ${base}/admin/don-hang`);
  return lines.join('\n');
}

// Gửi đơn tới Zalo chủ cửa hàng (nếu đã kết nối Zalo Bot trong trang quản trị). Trả về true nếu gửi được.
async function notifyOwner(o, base) {
  const token = db.getSecret('zbot_token'); const chat = db.getSecret('zbot_chat');
  if (!token || !chat) return false;
  try { await zalobot.sendText(token, chat, orderMessage(o, base)); return true; }
  catch (e) { console.error('Zalo Bot: chưa gửi được đơn', o.code, e.message); return false; }
}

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

router.post('/don-hang', async (req, res) => {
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
  const address = clean(b.address, 300); const note = clean(b.note, 1000);
  const o = db.createOrder({ name, phone, address, note, items });
  const sentToZalo = await notifyOwner({ code: o.code, name, phone, address, note, items, total: o.total }, res.locals.baseUrl);
  res.json({ ok: true, code: o.code, total: o.total, items, sentToZalo });
});

module.exports = router;
