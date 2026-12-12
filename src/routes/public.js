'use strict';
const express = require('express');
const db = require('../db');
const { todayVN, fmtDate } = require('../util');
const { priceWorkbook } = require('../excel');

const router = express.Router();

function boardContext() {
  const date = db.latestPriceDate();
  const rows = db.board(date);
  return { date, rows, updatedAt: date ? db.lastUpdatedAt(date) : null, isToday: date === todayVN(), categories: db.categories() };
}

router.get('/', (req, res) => {
  const ctx = boardContext();
  const withChange = ctx.rows.filter((r) => r.pct !== null && r.change !== 0);
  const up = [...withChange].filter((r) => r.change > 0).sort((a, b) => b.pct - a.pct).slice(0, 5);
  const down = [...withChange].filter((r) => r.change < 0).sort((a, b) => a.pct - b.pct).slice(0, 5);
  // Hero: mặt hàng tiêu biểu mỗi danh mục
  const featuredNames = ['Cải ngọt', 'Rau muống', 'Cà chua', 'Khoai tây Đà Lạt', 'Hành lá', 'Dưa leo', 'Cà rốt', 'Bắp cải trắng', 'Ớt hiểm'];
  const featured = featuredNames.map((n) => ctx.rows.find((r) => r.name === n)).filter(Boolean);
  const counts = {};
  for (const r of ctx.rows) counts[r.category_slug] = (counts[r.category_slug] || 0) + 1;
  res.render('home', { ...ctx, up, down, featured, counts, title: null });
});

router.get('/bang-gia', (req, res) => {
  const ctx = boardContext();
  res.render('prices', { ...ctx, activeCat: String(req.query['danh-muc'] || ''), q: String(req.query.q || ''), title: 'Bảng giá nông sản hôm nay' });
});

router.get('/bang-gia.xlsx', async (req, res, next) => {
  try {
    const ctx = boardContext();
    const wb = priceWorkbook(ctx.rows, ctx.date, res.locals.site);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="bang-gia-hung-thinh-${ctx.date || 'trong'}.xlsx"`);
    await wb.xlsx.write(res);
    res.end();
  } catch (e) { next(e); }
});

router.get('/bang-gia/:slug', (req, res, next) => {
  const p = db.productBySlug(req.params.slug);
  if (!p || !p.active) return next();
  const date = db.latestPriceDate();
  const row = db.board(date).find((r) => r.id === p.id);
  const hist = db.history(p.id, 90);
  const vals = hist.map((h) => h.wholesale);
  const last30 = hist.slice(-30).map((h) => h.wholesale);
  const stats = vals.length ? {
    min30: Math.min(...last30), max30: Math.max(...last30),
    avg30: Math.round(last30.reduce((a, b) => a + b, 0) / last30.length),
  } : null;
  const related = db.board(date).filter((r) => r.category_id === p.category_id && r.id !== p.id).slice(0, 6);
  res.render('product', { p, row, hist, stats, related, date, title: `Giá ${p.name.toLowerCase()} hôm nay` });
});

router.get('/gioi-thieu', (req, res) => res.render('about', { title: 'Về Hưng Thịnh' }));

router.get('/lien-he', (req, res) => res.render('contact', { title: 'Liên hệ', sent: req.query.sent === '1', error: null, form: { kind: req.query.loai === 'nha-hang' ? 'Nhà hàng, quán ăn' : '' } }));

router.post('/lien-he', (req, res) => {
  const form = {
    name: String(req.body.name || '').trim().slice(0, 120),
    phone: String(req.body.phone || '').trim().slice(0, 30),
    kind: String(req.body.kind || '').trim().slice(0, 60),
    body: String(req.body.body || '').trim().slice(0, 3000),
  };
  if (req.body.website) return res.redirect('/lien-he?sent=1'); // bẫy spam
  const digits = form.phone.replace(/\D/g, '');
  if (!form.name || digits.length < 9 || digits.length > 12) {
    return res.status(400).render('contact', { title: 'Liên hệ', sent: false, form, error: 'Hãy nhập họ tên và số điện thoại (9–12 chữ số) để chúng tôi gọi lại.' });
  }
  db.db.prepare('INSERT INTO messages(name, phone, kind, body, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(form.name, form.phone, form.kind, form.body, new Date().toISOString());
  res.redirect('/lien-he?sent=1#form');
});

router.get('/robots.txt', (req, res) => {
  res.type('text/plain').send(`User-agent: *\nDisallow: /admin\nSitemap: ${res.locals.baseUrl}/sitemap.xml\n`);
});

router.get('/sitemap.xml', (req, res) => {
  const base = res.locals.baseUrl;
  const today = todayVN();
  const urls = ['/', '/bang-gia', '/gioi-thieu', '/lien-he', ...db.board().map((r) => `/bang-gia/${r.slug}`)];
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => `<url><loc>${base}${u}</loc><lastmod>${today}</lastmod><changefreq>daily</changefreq></url>`).join('')}</urlset>`);
});

module.exports = router;
