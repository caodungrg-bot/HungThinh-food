'use strict';
// HUNG THINH FOOD - máy chủ web (Express + EJS + SQLite tích hợp của Node)
const path = require('node:path');
const fs = require('node:fs');

// Đọc file .env đơn giản (không cần thư viện dotenv)
const envFile = path.join(__dirname, '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const express = require('express');
const compression = require('compression');
const helmet = require('helmet');
const { seed } = require('./src/seed');
const util = require('./src/util');
const { getSettings, getSecret, UPLOAD_DIR } = require('./src/db');

seed(); // tạo dữ liệu mẫu nếu cơ sở dữ liệu còn trống

const app = express();
const PROD = process.env.NODE_ENV === 'production';
app.set('trust proxy', 1);
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.disable('x-powered-by');

// Mã phiên bản CSS/JS theo nội dung file, để trình duyệt tải bản mới sau mỗi lần cập nhật
const crypto = require('node:crypto');
function assetHash(...files) {
  const h = crypto.createHash('md5');
  for (const f of files) { try { h.update(fs.readFileSync(path.join(__dirname, 'public', f))); } catch (e) { /* bỏ qua */ } }
  return h.digest('hex').slice(0, 10);
}
app.locals.assetV = assetHash('css/site.css', 'js/site.js', 'js/cart.js');
app.locals.adminV = assetHash('css/admin.css', 'js/admin.js');

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      imgSrc: ["'self'", 'data:', 'blob:'],
      frameSrc: ['https://www.google.com', 'https://maps.google.com'],
      scriptSrc: ["'self'"],
      formAction: ["'self'"],
      upgradeInsecureRequests: PROD ? [] : null,
    },
  },
  crossOriginEmbedderPolicy: false,
}));
app.use(compression());
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public'), { maxAge: PROD ? '7d' : 0 }));
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: PROD ? '30d' : 0 }));

app.use((req, res, next) => {
  res.locals.u = util;
  res.locals.site = getSettings();
  res.locals.zbotOn = !!(getSecret('zbot_token') && getSecret('zbot_chat')); // đã kết nối Zalo Bot nhận đơn
  res.locals.path = req.path;
  res.locals.baseUrl = (process.env.SITE_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
  // Một địa chỉ duy nhất cho Google: www.hungthinhfood.com -> hungthinhfood.com
  if (process.env.SITE_URL && (req.method === 'GET' || req.method === 'HEAD')) {
    const want = new URL(res.locals.baseUrl).host;
    if (req.get('host') === 'www.' + want) return res.redirect(301, res.locals.baseUrl + req.originalUrl);
  }
  res.locals.canonical = res.locals.baseUrl + (req.path === '/' ? '/' : req.path.replace(/\/+$/, ''));
  next();
});

// Đếm lượt truy cập (xem trong Quản trị > Truy cập)
app.use(require('./src/stats').middleware((req) => !!require('./src/auth').sessionOf(req)));

app.use('/api', require('./src/routes/api'));
app.use('/admin', require('./src/routes/admin'));
app.use('/', require('./src/routes/public'));

app.use((req, res) => res.status(404).render('404', { title: 'Không tìm thấy trang' }));
app.use((err, req, res, _next) => {
  console.error(err);
  res.status(500).render('404', { title: 'Có lỗi xảy ra', error: true });
});

const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, () => console.log(`HUNG THINH FOOD đang chạy: http://localhost:${PORT}`));
