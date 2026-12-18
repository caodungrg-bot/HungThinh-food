'use strict';
const crypto = require('node:crypto');
const express = require('express');
const multer = require('multer');
const db = require('../db');
const auth = require('../auth');
const { todayVN, isISODate, parseMoney, slugify, addDays } = require('../util');
const { templateWorkbook, parsePriceFile, norm, ordersWorkbook } = require('../excel');
const path = require('node:path');
const images = require('../images');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

router.use((req, res, next) => { res.set('Cache-Control', 'no-store'); res.locals.path = req.path; res.locals.flash = null; res.locals.unread = 0; next(); });

// ---------- Đăng nhập ----------
router.get('/dang-nhap', (req, res) => {
  if (auth.sessionOf(req)) return res.redirect('/admin');
  res.render('admin/login', { error: null, next: safeNext(req.query.next) });
});

router.post('/dang-nhap', auth.loginLimiter, (req, res) => {
  const next = safeNext(req.body.next);
  if (!auth.checkPassword(req.body.password)) {
    req.loginFail();
    return res.status(401).render('admin/login', { error: 'Mật khẩu chưa đúng.', next });
  }
  req.loginOk();
  auth.login(res, req.secure);
  res.redirect(next);
});

function safeNext(n) { return typeof n === 'string' && /^\/admin(\/|$|\?)/.test(n) ? n : '/admin'; }

router.use(auth.requireAdmin);

router.post('/dang-xuat', (req, res) => { auth.logout(res); res.redirect('/admin/dang-nhap'); });

router.use((req, res, next) => {
  res.locals.unread = db.db.prepare('SELECT COUNT(*) AS n FROM messages WHERE is_read = 0').get().n;
  res.locals.newOrders = db.db.prepare('SELECT COUNT(*) AS n FROM orders WHERE is_done = 0').get().n;
  res.locals.newReviews = db.db.prepare('SELECT COUNT(*) AS n FROM reviews WHERE status = 0').get().n;
  res.locals.flash = req.query.ok || null;
  res.locals.flashErr = req.query.err || null;
  next();
});

// ---------- Nhập giá theo ngày ----------
router.get('/', (req, res) => {
  const date = isISODate(req.query.ngay) ? req.query.ngay : todayVN();
  const rows = db.board(date, { includeInactive: false });
  const dates = db.db.prepare('SELECT date, COUNT(*) AS n, MAX(updated_at) AS u FROM prices GROUP BY date ORDER BY date DESC LIMIT 10').all();
  const filled = rows.filter((r) => r.price_date === date).length;
  res.render('admin/prices', { title: 'Giá hôm nay', date, rows, dates, filled, today: todayVN(), addDays });
});

router.post('/gia', (req, res) => {
  const date = isISODate(req.body.date) ? req.body.date : todayVN();
  const ids = [].concat(req.body.id || []);
  const ws = [].concat(req.body.wholesale || []);
  const rs = [].concat(req.body.retail || []);
  const items = ids.map((id, i) => ({ product_id: Number(id), wholesale: parseMoney(ws[i]), retail: parseMoney(rs[i]) }))
    .filter((it) => Number.isInteger(it.product_id));
  const n = db.savePrices(date, items);
  res.redirect(`/admin?ngay=${date}&ok=${encodeURIComponent(`Đã lưu giá ${n} mặt hàng cho ngày ${date.split('-').reverse().join('/')}.`)}`);
});

// ---------- Import Excel ----------
const pending = new Map(); // token -> {date, items, exp}

router.get('/nhap-excel', (req, res) => {
  res.render('admin/import', { title: 'Nhập giá từ Excel', today: todayVN(), preview: null, error: null });
});

router.get('/file-mau.xlsx', async (req, res, next) => {
  try {
    const date = db.latestPriceDate();
    const wb = templateWorkbook(db.board(date), date);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="mau-nhap-gia-${todayVN()}.xlsx"`);
    await wb.xlsx.write(res); res.end();
  } catch (e) { next(e); }
});

router.post('/nhap-excel', upload.single('file'), async (req, res) => {
  // multer chạy trước nên kiểm tra CSRF lại ở đây (body có sau khi multer đọc)
  const date = isISODate(req.body.date) ? req.body.date : todayVN();
  const render = (extra) => res.render('admin/import', { title: 'Nhập giá từ Excel', today: todayVN(), preview: null, error: null, ...extra });
  if (!req.file) return render({ error: 'Hãy chọn file Excel (.xlsx) hoặc CSV.' });
  let parsed;
  try { parsed = await parsePriceFile(req.file.buffer, req.file.originalname); }
  catch (e) { return render({ error: e.message || 'Không đọc được file.' }); }

  const products = db.db.prepare('SELECT id, code, name, unit FROM products').all();
  const byCode = new Map(products.map((p) => [norm(p.code), p]));
  const byName = new Map(products.map((p) => [norm(p.name), p]));
  const current = new Map(db.board(db.latestPriceDate(date), { includeInactive: true }).map((r) => [r.id, r]));
  const usedIds = new Set();
  const rows = parsed.map((r) => {
    let p = byCode.get(norm(r.code)) || byName.get(norm(r.name));
    // tên trùng trong file báo giá (vd. 2 dòng "Cần tây") -> dòng sau khớp "... (loại khác)"
    if (p && !r.code && usedIds.has(p.id)) p = byName.get(norm(r.name + ' (loại khác)')) || p;
    if (p) usedIds.add(p.id);
    const cur = p ? current.get(p.id) : null;
    // file không có cột giá lẻ -> giữ giá lẻ đang có
    return { ...r, retail: r.retail === undefined ? cur?.retail ?? null : r.retail, product: p || null, old: cur?.wholesale ?? null };
  });
  const ok = rows.filter((r) => r.product && r.wholesale);
  const token = crypto.randomBytes(12).toString('hex');
  pending.set(token, { date, items: ok.map((r) => ({ product_id: r.product.id, wholesale: r.wholesale, retail: r.retail })), exp: Date.now() + 30 * 60 * 1000 });
  for (const [k, v] of pending) if (v.exp < Date.now()) pending.delete(k);
  render({ preview: { rows, ok: ok.length, token, date, filename: req.file.originalname } });
});

router.post('/nhap-excel/xac-nhan', (req, res) => {
  const job = pending.get(String(req.body.token || ''));
  if (!job || job.exp < Date.now()) return res.redirect('/admin/nhap-excel?ok=' + encodeURIComponent('Bản xem trước đã hết hạn, hãy tải file lên lại.'));
  pending.delete(req.body.token);
  const n = db.savePrices(job.date, job.items);
  res.redirect(`/admin?ngay=${job.date}&ok=${encodeURIComponent(`Đã nhập giá ${n} mặt hàng từ Excel.`)}`);
});

// ---------- Mặt hàng ----------
router.get('/mat-hang', (req, res) => {
  const rows = db.board(db.latestPriceDate(), { includeInactive: true });
  res.render('admin/products', { title: 'Mặt hàng', rows, categories: db.categories() });
});

function productForm(body) {
  return {
    name: String(body.name || '').trim().slice(0, 100),
    code: String(body.code || '').trim().toUpperCase().slice(0, 20),
    category_id: Number(body.category_id),
    unit: String(body.unit || 'kg').trim().slice(0, 30) || 'kg',
    origin: String(body.origin || '').trim().slice(0, 60),
    note: String(body.note || '').trim().slice(0, 300),
    active: body.active ? 1 : 0,
    featured: body.featured ? 1 : 0,
    sort: parseInt(body.sort, 10) || 0,
  };
}

router.get('/mat-hang/moi', (req, res) => {
  const next = db.db.prepare('SELECT COUNT(*) + 1 AS n FROM products').get().n;
  res.render('admin/product-form', { title: 'Thêm mặt hàng', p: { code: 'HT' + String(next).padStart(3, '0'), unit: 'kg', active: 1, sort: next }, categories: db.categories(), error: null });
});

router.get('/mat-hang/:id', (req, res, next) => {
  const p = db.db.prepare('SELECT * FROM products WHERE id = ?').get(Number(req.params.id));
  if (!p) return next();
  res.render('admin/product-form', { title: 'Sửa mặt hàng', p, categories: db.categories(), error: null });
});

const imgUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, /^image\/(jpeg|png|webp|avif|heic|heif)$/.test(file.mimetype)),
});

router.post('/mat-hang', imgUpload.single('photo'), async (req, res) => {
  const f = productForm(req.body);
  const id = req.body.id ? Number(req.body.id) : null;
  const old = id ? db.db.prepare('SELECT image FROM products WHERE id = ?').get(id) : null;
  const fail = (error) => res.status(400).render('admin/product-form', { title: id ? 'Sửa mặt hàng' : 'Thêm mặt hàng', p: { ...f, id, image: old ? old.image : '' }, categories: db.categories(), error });
  if (!f.name || !f.code || !f.category_id) return fail('Hãy nhập tên, mã và chọn danh mục.');

  // Ảnh: giữ ảnh cũ, xóa, hoặc thay bằng ảnh tải lên
  let image = old ? old.image : '';
  if (req.body.remove_image) image = '';
  if (req.file) {
    const name = `${slugify(f.code)}-${Date.now().toString(36)}`;
    try { await images.makeVariants(req.file.buffer, path.join(db.UPLOAD_DIR, name)); }
    catch (e) { return fail('Không xử lý được ảnh: ' + (e.message || 'file không hợp lệ') + '. Hãy dùng ảnh JPG hoặc PNG.'); }
    image = `/uploads/${name}`;
  }
  if (old && old.image && old.image !== image && old.image.startsWith('/uploads/')) {
    images.removeVariants(path.join(db.UPLOAD_DIR, path.basename(old.image)));
  }
  try {
    if (id) {
      db.db.prepare('UPDATE products SET name=?, code=?, category_id=?, unit=?, origin=?, note=?, active=?, featured=?, sort=?, image=? WHERE id=?')
        .run(f.name, f.code, f.category_id, f.unit, f.origin, f.note, f.active, f.featured, f.sort, image, id);
    } else {
      let slug = slugify(f.name); let i = 2;
      while (db.db.prepare('SELECT 1 FROM products WHERE slug = ?').get(slug)) slug = `${slugify(f.name)}-${i++}`;
      db.db.prepare('INSERT INTO products(code, slug, name, category_id, unit, origin, note, active, featured, sort, image) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
        .run(f.code, slug, f.name, f.category_id, f.unit, f.origin, f.note, f.active, f.featured, f.sort, image);
    }
  } catch (e) {
    if (/UNIQUE/.test(e.message)) return fail(`Mã "${f.code}" đã được dùng cho mặt hàng khác.`);
    throw e;
  }
  res.redirect('/admin/mat-hang?ok=' + encodeURIComponent(`Đã lưu "${f.name}".`));
});

// ---------- Tin nhắn ----------
router.get('/danh-gia', (req, res) => {
  const rows = db.db.prepare(`SELECT r.*, p.name AS product_name, p.slug AS product_slug FROM reviews r
    JOIN products p ON p.id = r.product_id ORDER BY (r.status = 0) DESC, r.created_at DESC LIMIT 500`).all();
  res.render('admin/reviews', { title: 'Đánh giá của khách', rows });
});

router.post('/danh-gia/:id', (req, res) => {
  const id = Number(req.params.id);
  const a = req.body.action;
  if (a === 'delete') db.db.prepare('DELETE FROM reviews WHERE id = ?').run(id);
  else if (a === 'show') db.db.prepare('UPDATE reviews SET status = 1 WHERE id = ?').run(id);
  else if (a === 'hide') db.db.prepare('UPDATE reviews SET status = 2 WHERE id = ?').run(id);
  else if (a === 'reply') db.db.prepare('UPDATE reviews SET reply = ? WHERE id = ?').run(String(req.body.reply || '').trim().slice(0, 1500), id);
  res.redirect('/admin/danh-gia#r' + id);
});

router.get('/tin-nhan', (req, res) => {
  const rows = db.db.prepare('SELECT * FROM messages ORDER BY created_at DESC LIMIT 300').all();
  res.render('admin/messages', { title: 'Khách liên hệ', rows });
});

router.post('/tin-nhan/:id', (req, res) => {
  const id = Number(req.params.id);
  if (req.body.action === 'delete') db.db.prepare('DELETE FROM messages WHERE id = ?').run(id);
  else db.db.prepare('UPDATE messages SET is_read = 1 - is_read WHERE id = ?').run(id);
  res.redirect('/admin/tin-nhan');
});

// ---------- Đơn hàng khách đặt trên web ----------
async function sendOrdersExcel(res, list, name, label) {
  const wb = ordersWorkbook(list, res.locals.site, label);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${name}.xlsx"`);
  await wb.xlsx.write(res); res.end();
}

// ---------- Lượt truy cập ----------
const PAGE_NAMES = { '/': 'Trang chủ', '/bang-gia': 'Bảng giá', '/san-pham': 'Sản phẩm', '/lien-he': 'Liên hệ', '/gioi-thieu': 'Giới thiệu', '/van-chuyen': 'Vận chuyển', '/nguon-anh': 'Nguồn ảnh' };
router.get('/truy-cap', (req, res) => {
  const days = [7, 30, 90].includes(Number(req.query.ky)) ? Number(req.query.ky) : 30;
  const r = require('../stats').report(days);
  const bySlug = db.db.prepare('SELECT name FROM products WHERE slug = ?');
  r.pages = r.pages.map((p) => {
    const m = p.path.match(/^\/bang-gia\/([^/]+)$/);
    const prod = m && bySlug.get(m[1]);
    return { ...p, name: PAGE_NAMES[p.path] || (prod ? prod.name : p.path) };
  });
  // Đơn hàng trong kỳ, theo ngày
  const from = r.series[0].day;
  const ordersByDay = {};
  for (const o of db.db.prepare('SELECT created_at FROM orders ORDER BY created_at DESC LIMIT 2000').all()) {
    const d = todayVN(new Date(o.created_at));
    if (d >= from) ordersByDay[d] = (ordersByDay[d] || 0) + 1;
  }
  r.series.forEach((s) => { s.orders = ordersByDay[s.day] || 0; });
  r.totalOrders = r.series.reduce((a, s) => a + s.orders, 0);
  res.render('admin/visits', { title: 'Lượt truy cập', days, r });
});

router.get('/don-hang', (req, res) => {
  const day = isISODate(req.query.ngay) ? req.query.ngay : '';
  const days = db.db.prepare('SELECT created_at FROM orders ORDER BY created_at DESC LIMIT 500').all()
    .map((r) => todayVN(new Date(r.created_at))).filter((d, i, a) => a.indexOf(d) === i).slice(0, 14);
  res.render('admin/orders', { title: 'Đơn hàng', rows: db.orders({ day }), day, days });
});

router.get('/don-hang/excel', async (req, res, next) => {
  try {
    const day = isISODate(req.query.ngay) ? req.query.ngay : '';
    const list = db.orders({ day });
    if (!list.length) return res.redirect('/admin/don-hang?ok=' + encodeURIComponent('Chưa có đơn hàng để xuất Excel.'));
    const label = day ? `ngày ${day.split('-').reverse().join('/')}` : 'tất cả đơn gần đây';
    await sendOrdersExcel(res, list, day ? `don-hang-${day}` : `don-hang-${todayVN()}`, label);
  } catch (e) { next(e); }
});

router.get('/don-hang/:code/excel', async (req, res, next) => {
  try {
    const o = db.orderByCode(req.params.code);
    if (!o) return res.redirect('/admin/don-hang');
    await sendOrdersExcel(res, [o], o.code, o.code);
  } catch (e) { next(e); }
});

router.post('/don-hang/:code', (req, res) => {
  const back = '/admin/don-hang' + (isISODate(req.body.ngay) ? `?ngay=${req.body.ngay}` : '');
  if (req.body.action === 'delete') db.db.prepare('DELETE FROM orders WHERE code = ?').run(req.params.code);
  else db.db.prepare('UPDATE orders SET is_done = 1 - is_done WHERE code = ?').run(req.params.code);
  res.redirect(back);
});

// ---------- Ảnh slider đầu trang ----------
router.get('/slider', (req, res) => res.render('admin/slides', { title: 'Ảnh đầu trang', slides: db.slides(), error: null }));

router.post('/slider', imgUpload.single('photo'), async (req, res) => {
  const fail = (error) => res.status(400).render('admin/slides', { title: 'Ảnh đầu trang', slides: db.slides(), error });
  const id = req.body.id ? Number(req.body.id) : null;
  const clean = (v, n) => String(v || '').trim().slice(0, n);
  const link = clean(req.body.link, 200);
  if (link && !/^(\/|https?:\/\/)/.test(link)) return fail('Đường dẫn nút phải bắt đầu bằng / hoặc http(s)://');
  const sort = parseInt(req.body.sort, 10) || 0;
  if (req.body.action === 'delete' && id) {
    const old = db.db.prepare('SELECT image FROM slides WHERE id = ?').get(id);
    if (old) images.removeSlide(path.join(db.UPLOAD_DIR, path.basename(old.image)));
    db.db.prepare('DELETE FROM slides WHERE id = ?').run(id);
    return res.redirect('/admin/slider?ok=' + encodeURIComponent('Đã xóa ảnh.'));
  }
  let image = id ? (db.db.prepare('SELECT image FROM slides WHERE id = ?').get(id) || {}).image : '';
  if (req.file) {
    const name = `slide-${Date.now().toString(36)}`;
    try { await images.makeSlide(req.file.buffer, path.join(db.UPLOAD_DIR, name)); }
    catch (e) { return fail('Không xử lý được ảnh: ' + (e.message || 'file không hợp lệ')); }
    if (image) images.removeSlide(path.join(db.UPLOAD_DIR, path.basename(image)));
    image = `/uploads/${name}`;
  }
  if (!image) return fail('Hãy chọn ảnh (nên dùng ảnh ngang, rộng từ 1600 px).');
  if (id) db.db.prepare('UPDATE slides SET image=?, title=?, subtitle=?, link=?, sort=? WHERE id=?').run(image, clean(req.body.title, 120), clean(req.body.subtitle, 240), link, sort, id);
  else db.db.prepare('INSERT INTO slides(image, title, subtitle, link, sort) VALUES (?,?,?,?,?)').run(image, clean(req.body.title, 120), clean(req.body.subtitle, 240), link, sort);
  res.redirect('/admin/slider?ok=' + encodeURIComponent('Đã lưu ảnh đầu trang.'));
});

// ---------- Cài đặt & sao lưu ----------
router.get('/cai-dat', (req, res) => res.render('admin/settings', {
  title: 'Thông tin cửa hàng',
  zbot: { hasToken: !!db.getSecret('zbot_token'), chat: db.getSecret('zbot_chat'), name: db.getSecret('zbot_name') },
}));

// Kết nối Zalo Bot để nhận đơn hàng qua Zalo
router.post('/zalo-bot', async (req, res) => {
  const zalobot = require('../zalobot');
  const back = (k, msg) => res.redirect(`/admin/cai-dat?${k}=${encodeURIComponent(msg)}#zalo-bot`);
  const a = req.body.action;
  try {
    if (a === 'clear') {
      ['zbot_token', 'zbot_chat', 'zbot_name'].forEach((k) => db.setSecret(k, ''));
      return back('ok', 'Đã ngắt kết nối Zalo Bot. Đơn mới sẽ không gửi qua Zalo nữa.');
    }
    if (a === 'token') {
      const token = String(req.body.token || '').trim();
      if (!/^\d+:[\w-]+$/.test(token)) return back('err', 'Mã bot (Bot Token) chưa đúng dạng. Hãy dán nguyên mã Zalo gửi cho bạn, ví dụ 1234567890:AbCd...');
      await zalobot.checkToken(token);
      db.setSecret('zbot_token', token); db.setSecret('zbot_chat', ''); db.setSecret('zbot_name', '');
      return back('ok', 'Đã lưu mã bot. Bước tiếp: dùng Zalo nhắn cho bot một tin bất kỳ, rồi bấm "Kết nối Zalo của tôi".');
    }
    const token = db.getSecret('zbot_token');
    if (!token) return back('err', 'Hãy lưu mã bot (Bot Token) trước.');
    if (a === 'connect') {
      const c = await zalobot.latestChat(token, 45);
      if (!c) return back('err', 'Chưa thấy tin nhắn nào gửi tới bot trong 45 giây. Bấm lại "Kết nối Zalo của tôi", rồi ngay sau đó mở Zalo nhắn cho bot một tin (ví dụ "xin chào") khi trang đang chờ.');
      db.setSecret('zbot_chat', c.chatId); db.setSecret('zbot_name', c.name);
      await zalobot.sendText(token, c.chatId, '✅ Đã kết nối với website Hưng Thịnh Food. Đơn khách đặt trên web sẽ được gửi vào đây.');
      return back('ok', `Đã kết nối. Đơn hàng mới sẽ gửi tới Zalo của ${c.name || 'bạn'}.`);
    }
    if (a === 'test') {
      const chat = db.getSecret('zbot_chat');
      if (!chat) return back('err', 'Chưa kết nối Zalo của bạn với bot.');
      await zalobot.sendText(token, chat, '🔔 Tin nhắn thử từ website Hưng Thịnh Food: kết nối đang hoạt động.');
      return back('ok', 'Đã gửi tin nhắn thử. Hãy kiểm tra Zalo.');
    }
    return back('err', 'Thao tác không hợp lệ.');
  } catch (e) {
    return back('err', `Zalo Bot báo lỗi: ${e.message}`);
  }
});

router.post('/cai-dat', (req, res) => {
  db.saveSettings(req.body);
  res.redirect('/admin/cai-dat?ok=' + encodeURIComponent('Đã lưu thông tin cửa hàng.'));
});

router.get('/sao-luu', (req, res) => {
  db.db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  res.download(db.DB_FILE, `hungthinh-sao-luu-${todayVN()}.db`);
});

module.exports = router;
