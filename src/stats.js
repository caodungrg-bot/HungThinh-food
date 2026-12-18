'use strict';
// Đếm lượt truy cập website (không dùng cookie, không lưu địa chỉ IP).
// Mỗi lượt xem trang được cộng vào bảng theo ngày. Khách được nhận ra trong một ngày
// bằng mã băm của (ngày + IP + trình duyệt + khóa bí mật), sang ngày mới thì không nối lại được.
const crypto = require('node:crypto');
const { db, getSecret, setSecret } = require('./db');
const { todayVN, addDays } = require('./util');

db.exec(`
CREATE TABLE IF NOT EXISTS visit_views (day TEXT NOT NULL, path TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, path));
CREATE TABLE IF NOT EXISTS visit_sources (day TEXT NOT NULL, source TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, source));
CREATE TABLE IF NOT EXISTS visit_people (day TEXT NOT NULL, h TEXT NOT NULL, PRIMARY KEY (day, h));
`);

let salt = getSecret('visit_salt');
if (!salt) { salt = crypto.randomBytes(16).toString('hex'); setSecret('visit_salt', salt); }
if (!getSecret('visit_since')) setSecret('visit_since', todayVN());

const BOT = /bot|crawl|spider|slurp|facebookexternalhit|facebookcatalog|meta-externalagent|preview|headless|lighthouse|pagespeed|curl|wget|python|java\/|go-http|node-fetch|axios|okhttp|monitor|uptime|whatsapp|telegram/i;

const addView = db.prepare('INSERT INTO visit_views(day, path, n) VALUES (?, ?, 1) ON CONFLICT(day, path) DO UPDATE SET n = n + 1');
const addSource = db.prepare('INSERT INTO visit_sources(day, source, n) VALUES (?, ?, 1) ON CONFLICT(day, source) DO UPDATE SET n = n + 1');
const addPerson = db.prepare('INSERT OR IGNORE INTO visit_people(day, h) VALUES (?, ?)');

// Khách tới từ đâu: theo trang dẫn sang (Referer) và các mã Facebook/Zalo/Google gắn vào đường dẫn
function sourceOf(req, ownHost) {
  const q = req.query || {};
  if (q.fbclid || /facebook|^fb$|instagram/i.test(q.utm_source || '')) return 'Facebook';
  if (q.zarsrc || /zalo/i.test(q.utm_source || '')) return 'Zalo';
  if (q.gclid) return 'Google';
  const ref = req.get('referer');
  if (!ref) return 'Gõ địa chỉ, dấu trang, ứng dụng';
  let host = '';
  try {
    const u = new URL(ref);
    if (u.host.replace(/^www\./, '') === ownHost.replace(/^www\./, '')) return null; // chuyển trang trong website, không tính là lượt vào mới
    host = u.hostname.replace(/^www\./, '');
  } catch (e) { return 'Trang khác'; }
  if (/(^|\.)google\./.test(host)) return 'Google';
  if (/facebook\.com$|fb\.com$|fb\.me$|messenger\.com$|instagram\.com$/.test(host)) return 'Facebook';
  if (/zalo/.test(host)) return 'Zalo';
  if (/bing\.com$|coccoc\.com$|yahoo\.|duckduckgo\.com$/.test(host)) return 'Công cụ tìm kiếm khác';
  if (/tiktok\.com$/.test(host)) return 'TikTok';
  if (/youtube\.com$|youtu\.be$/.test(host)) return 'YouTube';
  return 'Trang khác';
}

// Phần mềm trung gian: ghi lượt xem sau khi trang HTML trả về thành công
function middleware(isAdmin) {
  return (req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/admin') || req.path.startsWith('/api')) return next();
    const ua = req.get('user-agent') || '';
    if (!ua || BOT.test(ua) || /prefetch|prerender/i.test(req.get('sec-purpose') || req.get('purpose') || '')) return next();
    if (!/text\/html/.test(req.get('accept') || '')) return next();
    res.on('finish', () => {
      try {
        if (res.statusCode !== 200 || !/text\/html/.test(res.get('content-type') || '')) return;
        if (isAdmin(req)) return; // không đếm lượt chủ cửa hàng xem khi đang đăng nhập quản trị
        const day = todayVN();
        addView.run(day, req.path.slice(0, 160));
        const h = crypto.createHash('sha256').update(`${day}|${req.ip}|${ua}|${salt}`).digest('hex').slice(0, 24);
        addPerson.run(day, h);
        const src = sourceOf(req, req.get('host') || '');
        if (src) addSource.run(day, src);
      } catch (e) { console.error('Lỗi đếm truy cập:', e.message); }
    });
    next();
  };
}

// Xóa mã khách cũ (chỉ cần để đếm khách theo ngày); giữ số đếm tổng hợp
function cleanup() {
  const day = todayVN();
  const per = db.prepare('SELECT day, COUNT(*) AS n FROM visit_people WHERE day < ? GROUP BY day').all(addDays(day, -1));
  if (!per.length) return;
  const keep = db.prepare("INSERT INTO visit_sources(day, source, n) VALUES (?, '_people', ?) ON CONFLICT(day, source) DO UPDATE SET n = excluded.n");
  for (const r of per) keep.run(r.day, r.n);
  db.prepare('DELETE FROM visit_people WHERE day < ?').run(addDays(day, -1));
}
cleanup();
setInterval(cleanup, 6 * 3600 * 1000).unref();

function peopleOn(day) {
  const live = db.prepare('SELECT COUNT(*) AS n FROM visit_people WHERE day = ?').get(day).n;
  if (live) return live;
  const r = db.prepare("SELECT n FROM visit_sources WHERE day = ? AND source = '_people'").get(day);
  return r ? r.n : 0;
}

// Số liệu cho trang quản trị
function report(days) {
  const today = todayVN();
  const from = addDays(today, -(days - 1));
  const views = new Map(db.prepare('SELECT day, SUM(n) AS n FROM visit_views WHERE day >= ? GROUP BY day').all(from).map((r) => [r.day, r.n]));
  const series = [];
  for (let i = 0; i < days; i++) {
    const d = addDays(from, i);
    series.push({ day: d, views: views.get(d) || 0, people: peopleOn(d) });
  }
  const sum = (k) => series.reduce((a, r) => a + r[k], 0);
  const sources = db.prepare("SELECT source, SUM(n) AS n FROM visit_sources WHERE day >= ? AND source <> '_people' GROUP BY source ORDER BY n DESC").all(from);
  const pages = db.prepare('SELECT path, SUM(n) AS n FROM visit_views WHERE day >= ? GROUP BY path ORDER BY n DESC LIMIT 15').all(from);
  return {
    today: series[series.length - 1], yesterday: series[series.length - 2] || { views: 0, people: 0 },
    series, totalViews: sum('views'), totalPeople: sum('people'), sources, pages,
    since: getSecret('visit_since'),
  };
}

module.exports = { middleware, report, sourceOf, BOT };
