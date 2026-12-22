'use strict';
const express = require('express');
const db = require('../db');
const util = require('../util');
const { todayVN, fmtDate } = util;
const { priceWorkbook } = require('../excel');
const noiDung = require('../data/noi-dung');

const router = express.Router();

function boardContext() {
  const date = db.latestPriceDate();
  const rows = db.board(date);
  return {
    date, rows, updatedAt: date ? db.lastUpdatedAt(date) : null, isToday: date === todayVN(), categories: db.categories().filter((c) => rows.some((r) => r.category_id === c.id)),
    hasRetail: rows.some((r) => r.retail),
    hasChange: false, // không hiện biến động giá theo ngày cho khách
  };
}

let credits = {};
try { credits = require('../data/image-credits.json'); } catch { credits = {}; }
const creditOf = (image) => (image && image.startsWith('/img/sp/') ? credits[image.slice(8)] || null : null);

function groupByCategory(rows, categories, perCat, keepEmpty = false) {
  return categories.map((c) => {
    const list = rows.filter((r) => r.category_id === c.id);
    // ưu tiên mặt hàng tiêu biểu, rồi mặt hàng có ảnh
    const sorted = [...list].sort((x, y) => (y.featured - x.featured) || ((y.image ? 1 : 0) - (x.image ? 1 : 0)));
    return { ...c, total: list.length, items: perCat ? sorted.slice(0, perCat) : list, cover: (sorted.find((r) => r.image) || {}).image || '' };
  }).filter((g) => keepEmpty || g.total);
}

router.get('/', (req, res) => {
  const ctx = boardContext();
  let featured = ctx.rows.filter((r) => r.featured && r.wholesale);
  if (featured.length < 8) featured = featured.concat(ctx.rows.filter((r) => !r.featured && r.image && r.wholesale)).slice(0, 8);
  const groups = groupByCategory(ctx.rows, ctx.categories, 4);
  // Slider: ảnh admin tải lên; nếu chưa có thì dùng ảnh các nhóm hàng
  let slides = db.slides().map((s) => ({ ...s, wide: `${s.image}-l.webp`, tall: `${s.image}-p.webp` }));
  if (!slides.length) {
    const text = {
      'rau-la': ['Rau xanh lấy mỗi đêm tại chợ đầu mối Thủ Đức', 'Nhặt theo từng đơn, giao tận bếp 24/7'],
      'cu-qua': ['Củ quả Đà Lạt và miền Tây, đơn giá cập nhật mỗi ngày', `Hơn ${Math.floor(ctx.rows.length / 10) * 10} mặt hàng cho nhà hàng, bếp ăn và gia đình`],
      'trai-cay': ['Trái cây tươi cho quán, tiệc và gia đình', 'Xem đơn giá hôm nay, đặt hàng qua Zalo'],
    };
    // ảnh banner riêng (public/img/hero), đủ nét cho màn hình rộng
    slides = groups.filter((g) => text[g.slug]).map((g) => ({
      title: text[g.slug][0], subtitle: text[g.slug][1], link: '/bang-gia', wide: `/img/hero/${g.slug}-2-l.webp?v=ai1`, tall: `/img/hero/${g.slug}-2-p.webp?v=ai1`, fallback: true,
    }));
  }
  const up = ctx.rows.filter((r) => r.change > 0).length;
  const down = ctx.rows.filter((r) => r.change < 0).length;
  res.render('home', { ...ctx, featured, groups, slides, priceRows: featured.slice(0, 8), up, down, guidePages: noiDung.pages, title: null });
});

router.get('/san-pham', (req, res) => {
  const ctx = boardContext();
  res.render('products', { ...ctx, groups: groupByCategory(ctx.rows, db.categories(), 0, true), title: 'Sản phẩm rau củ, trái cây, nấm, gia vị' });
});

router.get('/bang-gia', (req, res) => {
  const ctx = boardContext();
  res.render('prices', { ...ctx, activeCat: String(req.query['danh-muc'] || ''), q: String(req.query.q || ''), title: 'Bảng giá rau củ, trái cây hôm nay' });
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

// Tiêu đề Google của từng món: có giá trong ngày mới ghi "hôm nay", giá cũ thì ghi rõ ngày của giá đó
function priceTitle(p, row) {
  const name = p.name.toLowerCase();
  if (!row || !row.wholesale) return `Giá ${name}, chợ đầu mối Thủ Đức`;
  const when = row.price_date === todayVN() ? 'hôm nay' : 'mới nhất';
  const t = `Giá ${name} ${when} ${fmtDate(row.price_date, { year: false })}: ${util.fmtMoney(row.wholesale)}đ/${p.unit}`;
  const market = ', chợ đầu mối Thủ Đức';
  return t.length + market.length <= 65 ? t + market : t;
}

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
  // mặt hàng trước / sau trong cùng nhóm (đi vòng)
  const same = db.board(date).filter((r) => r.category_id === p.category_id);
  const at = same.findIndex((r) => r.id === p.id);
  const nav = same.length > 1 && at >= 0
    ? { prev: same[(at - 1 + same.length) % same.length], next: same[(at + 1) % same.length], pos: at + 1, total: same.length }
    : null;
  const info = noiDung.products[p.slug] || null;
  const guides = noiDung.posts.filter((x) => x.items.includes(p.slug)).map((x) => ({ href: `/meo-bep/${x.slug}`, nav: x.nav }));
  const reviews = db.reviewsOf(p.id);
  const rstats = db.reviewStats(p.id);
  const rv = req.query['danh-gia'];
  res.render('product', { p, info, guides, row, hist, stats, related, nav, date, reviews, rstats, reviewSent: rv === 'ok', reviewError: rv === 'loi', credit: creditOf(p.image), title: priceTitle(p, row) });
});

// Khách gửi đánh giá: lưu ở trạng thái chờ duyệt, cửa hàng duyệt trong trang quản trị rồi mới hiện
const reviewHits = new Map(); // ip -> {n, t}: tối đa 5 đánh giá / giờ / IP
router.post('/bang-gia/:slug/danh-gia', (req, res, next) => {
  const p = db.productBySlug(req.params.slug);
  if (!p || !p.active) return next();
  const back = `/bang-gia/${p.slug}`;
  if (req.body.website) return res.redirect(`${back}?danh-gia=ok#danh-gia`); // bẫy spam
  const name = String(req.body.name || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  const body = String(req.body.body || '').replace(/\r\n/g, '\n').trim().slice(0, 1500);
  const rating = Number(req.body.rating);
  if (!name || !Number.isInteger(rating) || rating < 1 || rating > 5) return res.redirect(`${back}?danh-gia=loi#danh-gia`);
  const now = Date.now();
  const h = reviewHits.get(req.ip) || { n: 0, t: now };
  if (now - h.t > 60 * 60 * 1000) { h.n = 0; h.t = now; }
  if (h.n >= 5) return res.redirect(`${back}?danh-gia=ok#danh-gia`);
  h.n++; reviewHits.set(req.ip, h);
  db.addReview({ productId: p.id, name, rating, body });
  res.redirect(`${back}?danh-gia=ok#danh-gia`);
});

router.get('/nguon-anh', (req, res) => {
  const used = new Map();
  for (const r of db.board(db.latestPriceDate())) {
    const c = creditOf(r.image);
    if (c) { if (!used.has(r.image)) used.set(r.image, { ...c, image: r.image, names: [] }); used.get(r.image).names.push(r.name); }
  }
  res.render('credits', { title: 'Nguồn ảnh minh họa', list: [...used.values()] });
});

router.get('/gioi-thieu', (req, res) => res.render('about', { title: 'Giới thiệu Hưng Thịnh Food, nông sản chợ Thủ Đức', description: 'Hưng Thịnh Food thu mua rau củ, trái cây mỗi ngày tại chợ đầu mối Thủ Đức và các vùng trồng Đà Lạt, miền Tây, Củ Chi; cung cấp cho nhà hàng, bếp ăn, trường học và gia đình tại TP.HCM.' }));
router.get('/van-chuyen', (req, res) => res.render('shipping', { title: 'Vận chuyển, miễn phí cho đơn từ ' + util.freeKg(res.locals.site) + 'kg' }));

// Trang theo nhóm khách và bài Mẹo bếp (nội dung ở src/data/noi-dung.js)
function renderGuide(res, c, kind) {
  const date = db.latestPriceDate();
  const rows = db.board(date);
  const items = c.items.map((slug) => rows.find((r) => r.slug === slug)).filter(Boolean);
  const cover = items.find((r) => r.image);
  const list = kind === 'bai' ? noiDung.posts : noiDung.pages;
  const others = list.filter((x) => x !== c).map((x) => ({ href: (kind === 'bai' ? '/meo-bep/' : '/') + x.slug, nav: x.nav }));
  if (kind !== 'bai') others.push({ href: '/meo-bep', nav: 'Mẹo bếp' });
  res.render('noi-dung', { c, kind, items, date, others, title: c.title, ogImage: cover ? util.img(cover.image, 'm') : '/img/og-cover.jpg' });
}
for (const c of noiDung.pages) router.get('/' + c.slug, (req, res) => renderGuide(res, c, 'trang'));
router.get('/meo-bep', (req, res) => res.render('meo-bep', { title: 'Mẹo bếp: chọn, giữ rau củ tươi', posts: noiDung.posts }));
router.get('/meo-bep/:slug', (req, res, next) => {
  const c = noiDung.posts.find((x) => x.slug === req.params.slug);
  if (!c) return next();
  renderGuide(res, c, 'bai');
});

router.get('/lien-he', (req, res) => res.render('contact', { title: 'Liên hệ đặt hàng, báo giá', description: 'Liên hệ Hưng Thịnh Food để đặt rau củ, trái cây và nhận báo giá sỉ: điện thoại, Zalo, địa chỉ và bản đồ.', sent: req.query.sent === '1', error: null, form: { kind: req.query.loai === 'nha-hang' ? 'Nhà hàng, quán ăn' : '' } }));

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
  res.type('text/plain').send(`User-agent: *\nDisallow: /admin\nDisallow: /api/\nSitemap: ${res.locals.baseUrl}/sitemap.xml\n`);
});

router.get('/sitemap.xml', (req, res) => {
  const base = res.locals.baseUrl;
  const priced = db.latestPriceDate(); // ngày đổi giá gần nhất: lastmod phải đúng thì Google mới dùng
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const pages = [['/', 1.0, priced], ['/bang-gia', 0.9, priced], ['/san-pham', 0.8, priced], ['/van-chuyen', 0.6], ['/gioi-thieu', 0.6], ['/lien-he', 0.6], ['/meo-bep', 0.6], ['/nguon-anh', 0.2]]
    .concat(noiDung.pages.map((c) => ['/' + c.slug, 0.8, c.updated]), noiDung.posts.map((c) => ['/meo-bep/' + c.slug, 0.6, c.updated || c.date]))
    .map(([loc, pr, mod]) => ({ loc, pr, mod }));
  const items = db.board().map((r) => ({ loc: `/bang-gia/${r.slug}`, pr: 0.7, mod: priced, img: r.image ? util.img(r.image, 'm') : '', name: r.name }));
  const body = pages.concat(items).map((x) => `<url><loc>${base}${x.loc}</loc>${x.mod ? `<lastmod>${x.mod}</lastmod>` : ''}<priority>${x.pr.toFixed(1)}</priority>${x.img ? `<image:image><image:loc>${base}${x.img}</image:loc><image:title>${esc(x.name)}</image:title></image:image>` : ''}</url>`).join('');
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">${body}</urlset>`);
});

module.exports = router;
