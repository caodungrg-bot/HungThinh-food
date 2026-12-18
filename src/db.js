'use strict';
const path = require('node:path');
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');
const { todayVN } = require('./util');

const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, '..', 'data'));
fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_FILE = path.join(DATA_DIR, 'hungthinh.db');

const db = new DatabaseSync(DB_FILE);
db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  category_id INTEGER NOT NULL REFERENCES categories(id),
  unit TEXT NOT NULL DEFAULT 'kg',
  origin TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS prices (
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  wholesale INTEGER NOT NULL,
  retail INTEGER,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (product_id, date)
);
CREATE INDEX IF NOT EXISTS idx_prices_date ON prices(date);

CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  is_read INTEGER NOT NULL DEFAULT 0
);

-- Đánh giá của khách cho từng mặt hàng. status: 0 chờ duyệt, 1 đang hiện, 2 đã ẩn
CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  rating INTEGER NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  reply TEXT NOT NULL DEFAULT '',
  status INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_reviews_product ON reviews(product_id, status);

CREATE TABLE IF NOT EXISTS slides (
  id INTEGER PRIMARY KEY,
  image TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  subtitle TEXT NOT NULL DEFAULT '',
  link TEXT NOT NULL DEFAULT '',
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  address TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  items TEXT NOT NULL,
  total INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  is_done INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`);

// Nâng cấp CSDL cũ: thêm cột nếu chưa có
const cols = db.prepare('PRAGMA table_info(products)').all().map((c) => c.name);
if (!cols.includes('image')) db.exec("ALTER TABLE products ADD COLUMN image TEXT NOT NULL DEFAULT ''");
if (!cols.includes('featured')) db.exec('ALTER TABLE products ADD COLUMN featured INTEGER NOT NULL DEFAULT 0');

const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const DEFAULT_SETTINGS = {
  company: 'Công ty TNHH TM Hưng Thịnh Food',
  phone: '0397 497 954',
  zalo: '0397497954',
  email: 'congtyhungthinhfood@gmail.com',
  address: 'Số 141, Quốc Lộ 1A, Phường Tam Bình, Thành Phố Hồ Chí Minh',
  hours: 'Nhận đơn 7:00 – 24:00, giao hàng 24/7',
  wholesale_note: 'Đơn giá tham khảo theo báo giá của Hưng Thịnh Food, có thể thay đổi theo giá chợ. Liên hệ để có giá theo số lượng và điều kiện công nợ.',
  map_query: 'Số 141 Quốc Lộ 1A, Phường Tam Bình, Thành Phố Hồ Chí Minh',
  google_verify: '',
  facebook: 'https://www.facebook.com/profile.php?id=61597435991560',
  freeship_kg: '30', // đơn từ bao nhiêu kg thì miễn phí vận chuyển
};

// Đổi số điện thoại, Zalo cũ sang số mới (nếu chưa từng sửa khác đi trong trang quản trị)
for (const [key, olds] of [['phone', ['0969 769 443', '0969769443', '0969.769.443']], ['zalo', ['0969769443', '0969 769 443']]]) {
  for (const old of olds) db.prepare('UPDATE settings SET value = ? WHERE key = ? AND value = ?').run(DEFAULT_SETTINGS[key], key, old);
}

// Đổi giờ làm việc cũ (nếu chưa từng sửa trong trang quản trị) sang giờ mới
for (const old of ['Nhận đơn 7:00 – 22:00, giao hàng 3:00 – 7:00 sáng hằng ngày', 'Nhận đơn 7:00 – 24:00, giao hàng 0:00 – 12:00, hoạt động 24/7']) {
  db.prepare('UPDATE settings SET value = ? WHERE key = ? AND value = ?').run(DEFAULT_SETTINGS.hours, 'hours', old);
}

function getSettings() {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const s = { ...DEFAULT_SETTINGS };
  for (const r of rows) if (!r.key.startsWith('zbot_')) s[r.key] = r.value;
  return s;
}

// Thông tin Zalo Bot (bí mật, không đưa ra giao diện): zbot_token, zbot_chat, zbot_name
function getSecret(key) { const r = db.prepare('SELECT value FROM settings WHERE key = ?').get(key); return r ? r.value : ''; }
function setSecret(key, value) {
  if (!value) db.prepare('DELETE FROM settings WHERE key = ?').run(key);
  else db.prepare('INSERT INTO settings(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, String(value));
}

function saveSettings(obj) {
  // Mã Google: nhận cả thẻ <meta ... content="..."> dán nguyên vào
  if (typeof obj.google_verify === 'string') {
    const m = obj.google_verify.match(/content\s*=\s*["']([^"']+)["']/i);
    obj = { ...obj, google_verify: (m ? m[1] : obj.google_verify).replace(/[^\w-]/g, '').slice(0, 100) };
  }
  const st = db.prepare('INSERT INTO settings(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  tx(() => { for (const k of Object.keys(DEFAULT_SETTINGS)) if (k in obj) st.run(k, String(obj[k] ?? '').trim()); });
}

function tx(fn) {
  db.exec('BEGIN');
  try { const r = fn(); db.exec('COMMIT'); return r; }
  catch (e) { db.exec('ROLLBACK'); throw e; }
}

function slides() {
  return db.prepare('SELECT * FROM slides ORDER BY sort, id').all();
}

function categories() {
  return db.prepare('SELECT * FROM categories ORDER BY sort, id').all();
}

/** Ngày gần nhất (<= hôm nay) có giá. */
function latestPriceDate(onOrBefore = todayVN()) {
  const r = db.prepare('SELECT MAX(date) AS d FROM prices WHERE date <= ?').get(onOrBefore);
  return r && r.d ? r.d : null;
}

/**
 * Bảng giá tại một ngày: với mỗi sản phẩm đang bán lấy giá gần nhất <= date,
 * và giá liền trước đó để tính biến động.
 */
function board(date = latestPriceDate(), { includeInactive = false } = {}) {
  const products = db.prepare(`
    SELECT p.*, c.name AS category_name, c.slug AS category_slug, c.sort AS category_sort
    FROM products p JOIN categories c ON c.id = p.category_id
    ${includeInactive ? '' : 'WHERE p.active = 1'}
    ORDER BY c.sort, p.sort, p.name`).all();
  if (!date) return products.map((p) => ({ ...p, wholesale: null, retail: null, prev: null, change: null, pct: null, price_date: null }));

  const rows = db.prepare(`
    SELECT product_id, date, wholesale, retail, updated_at FROM (
      SELECT pr.*, ROW_NUMBER() OVER (PARTITION BY product_id ORDER BY date DESC) AS rn
      FROM prices pr WHERE date <= ?
    ) WHERE rn <= 2 ORDER BY product_id, date DESC`).all(date);
  const map = new Map();
  for (const r of rows) {
    if (!map.has(r.product_id)) map.set(r.product_id, []);
    map.get(r.product_id).push(r);
  }
  return products.map((p) => {
    const [cur, prev] = map.get(p.id) || [];
    const change = cur && prev ? cur.wholesale - prev.wholesale : null;
    return {
      ...p,
      wholesale: cur ? cur.wholesale : null,
      retail: cur ? cur.retail : null,
      price_date: cur ? cur.date : null,
      updated_at: cur ? cur.updated_at : null,
      prev: prev ? prev.wholesale : null,
      change,
      pct: change !== null && prev.wholesale ? (change / prev.wholesale) * 100 : null,
    };
  });
}

function lastUpdatedAt(date) {
  const r = db.prepare('SELECT MAX(updated_at) AS u FROM prices WHERE date = ?').get(date);
  return r ? r.u : null;
}

function productBySlug(slug) {
  return db.prepare(`SELECT p.*, c.name AS category_name, c.slug AS category_slug
    FROM products p JOIN categories c ON c.id = p.category_id WHERE p.slug = ?`).get(slug);
}

function history(productId, days = 90) {
  return db.prepare(`SELECT date, wholesale, retail FROM prices
    WHERE product_id = ? AND date >= date((SELECT MAX(date) FROM prices WHERE product_id = ?), ?)
    ORDER BY date`).all(productId, productId, `-${Math.max(1, days) - 1} days`);
}

const upsertPriceStmt = () => db.prepare(`INSERT INTO prices(product_id, date, wholesale, retail, updated_at)
  VALUES (?, ?, ?, ?, ?)
  ON CONFLICT(product_id, date) DO UPDATE SET wholesale = excluded.wholesale, retail = excluded.retail, updated_at = excluded.updated_at`);

/** items: [{product_id, wholesale, retail}] */
function savePrices(date, items) {
  const st = upsertPriceStmt();
  const del = db.prepare('DELETE FROM prices WHERE product_id = ? AND date = ?');
  const now = new Date().toISOString();
  let saved = 0;
  tx(() => {
    for (const it of items) {
      if (it.wholesale === null || it.wholesale === undefined) { del.run(it.product_id, date); continue; }
      st.run(it.product_id, date, it.wholesale, it.retail ?? null, now);
      saved++;
    }
  });
  return saved;
}

// ---------- Đơn hàng khách đặt trên web ----------
/** items: [{code, name, unit, qty, price}] (price null = liên hệ) */
function createOrder({ name, phone, address, note, items }) {
  const total = items.reduce((t, it) => t + (it.price ? Math.round(it.price * it.qty) : 0), 0);
  const now = new Date();
  const day = todayVN(now).replace(/-/g, '').slice(2); // 261214
  const n = db.prepare('SELECT COUNT(*) AS n FROM orders WHERE code LIKE ?').get(`DH${day}-%`).n + 1;
  let code = `DH${day}-${String(n).padStart(3, '0')}`;
  while (db.prepare('SELECT 1 FROM orders WHERE code = ?').get(code)) code += 'x';
  db.prepare('INSERT INTO orders(code, name, phone, address, note, items, total, created_at) VALUES (?,?,?,?,?,?,?,?)')
    .run(code, name, phone, address, note, JSON.stringify(items), total, now.toISOString());
  return { code, total, created_at: now.toISOString() };
}

function parseOrder(o) { return o ? { ...o, items: JSON.parse(o.items) } : o; }

function orders({ day } = {}) {
  const rows = db.prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT 500').all().map(parseOrder);
  return day ? rows.filter((o) => todayVN(new Date(o.created_at)) === day) : rows;
}

function orderByCode(code) { return parseOrder(db.prepare('SELECT * FROM orders WHERE code = ?').get(code)); }

// ---------- Đánh giá mặt hàng ----------
function addReview({ productId, name, rating, body }) {
  db.prepare('INSERT INTO reviews(product_id, name, rating, body, created_at) VALUES (?,?,?,?,?)')
    .run(productId, name, rating, body, new Date().toISOString());
}
function reviewsOf(productId) {
  return db.prepare('SELECT * FROM reviews WHERE product_id = ? AND status = 1 ORDER BY created_at DESC LIMIT 100').all(productId);
}
function reviewStats(productId) {
  const r = db.prepare('SELECT COUNT(*) AS n, AVG(rating) AS avg FROM reviews WHERE product_id = ? AND status = 1').get(productId);
  return { n: r.n, avg: r.n ? Math.round(r.avg * 10) / 10 : 0 };
}

module.exports = {
  getSecret, setSecret,
  addReview, reviewsOf, reviewStats,
  createOrder, orders, orderByCode,
  db, DB_FILE, DATA_DIR, UPLOAD_DIR, tx, categories, slides, getSettings, saveSettings, DEFAULT_SETTINGS,
  latestPriceDate, board, lastUpdatedAt, productBySlug, history, savePrices, upsertPriceStmt,
};
