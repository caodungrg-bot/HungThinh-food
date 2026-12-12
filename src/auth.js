'use strict';
// Đăng nhập admin bằng mật khẩu trong biến môi trường, phiên lưu trong cookie ký HMAC.
const crypto = require('node:crypto');

const COOKIE = 'ht_admin';
const MAX_AGE_MS = 1000 * 60 * 60 * 12; // 12 giờ

function secret() {
  return process.env.SESSION_SECRET || 'dev-secret-hay-doi-trong-.env';
}

function sign(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const mac = crypto.createHmac('sha256', secret()).update(body).digest('base64url');
  return `${body}.${mac}`;
}

function verify(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [body, mac] = token.split('.');
  const expect = crypto.createHmac('sha256', secret()).update(body).digest('base64url');
  const a = Buffer.from(mac); const b = Buffer.from(expect);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString());
    if (!p.exp || p.exp < Date.now()) return null;
    return p;
  } catch { return null; }
}

function parseCookies(req) {
  const out = {};
  const h = req.headers.cookie;
  if (!h) return out;
  for (const part of h.split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function checkPassword(input) {
  const pw = process.env.ADMIN_PASSWORD || 'admin123';
  const a = crypto.createHash('sha256').update(String(input || '')).digest();
  const b = crypto.createHash('sha256').update(pw).digest();
  return crypto.timingSafeEqual(a, b);
}

function login(res, secure) {
  const csrf = crypto.randomBytes(18).toString('base64url');
  const token = sign({ u: 'admin', csrf, exp: Date.now() + MAX_AGE_MS });
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure, maxAge: MAX_AGE_MS, path: '/' });
}

function logout(res) { res.clearCookie(COOKIE, { path: '/' }); }

function sessionOf(req) { return verify(parseCookies(req)[COOKIE]); }

/** Bắt buộc đăng nhập; gắn res.locals.csrf; kiểm tra CSRF với mọi POST. */
function requireAdmin(req, res, next) {
  const s = sessionOf(req);
  if (!s) return res.redirect('/admin/dang-nhap?next=' + encodeURIComponent(req.originalUrl));
  req.admin = s;
  res.locals.csrf = s.csrf;
  if (req.method === 'POST') {
    const sent = (req.body && req.body._csrf) || req.get('x-csrf-token') || (req.query && req.query._csrf);
    if (sent !== s.csrf) return res.status(403).send('Phiên làm việc đã hết hạn. Hãy tải lại trang rồi thử lại.');
  }
  next();
}

// Giới hạn số lần đăng nhập sai theo IP
const attempts = new Map();
function loginLimiter(req, res, next) {
  const ip = req.ip;
  const now = Date.now();
  const rec = attempts.get(ip) || { n: 0, t: now };
  if (now - rec.t > 15 * 60 * 1000) { rec.n = 0; rec.t = now; }
  attempts.set(ip, rec);
  if (rec.n >= 8) return res.status(429).render('admin/login', { error: 'Sai mật khẩu quá nhiều lần. Hãy thử lại sau 15 phút.', next: '/admin' });
  req.loginFail = () => { rec.n++; };
  req.loginOk = () => attempts.delete(ip);
  next();
}

module.exports = { checkPassword, login, logout, sessionOf, requireAdmin, loginLimiter };
