'use strict';
// Nạp danh mục, mặt hàng và đơn giá từ src/data/catalog.json (tạo từ file báo giá Excel).
// CSDL trống: nạp toàn bộ. CSDL đã có dữ liệu: khi catalog.json đổi phiên bản (`version`) thì đồng bộ một lần:
// thêm/cập nhật mặt hàng theo mã, ẩn mặt hàng không còn trong danh mục, ghi giá hôm nay.
// Ảnh do admin tải lên (/uploads) được giữ nguyên. Liên hệ, cài đặt và slide không bị đụng tới.
// `npm run seed -- --reset` xóa và nạp lại mặt hàng + giá.
const fs = require('node:fs');
const path = require('node:path');
const { db, tx, upsertPriceStmt } = require('./db');
const { todayVN, slugify } = require('./util');

const catalog = require('./data/catalog.json');
const IMG_DIR = path.join(__dirname, '..', 'public', 'img', 'sp');
const VERSION_KEY = 'catalog_version';

// Mặt hàng hiện ở trang chủ (sửa được trong admin)
const FEATURED = ['Cải ngọt cắt gốc', 'Rau muống nước nguyên bó', 'Cà chua nguyên trái', 'Khoai tây', 'Hành lá làm sạch',
  'Dưa leo', 'Cà rốt', 'Bắp cải trắng', 'Ớt hiểm', 'Nấm kim châm', 'Bưởi da xanh', 'Trứng gà'];

const imagePath = (key) => (key && fs.existsSync(path.join(IMG_DIR, `${key}-m.webp`)) ? `/img/sp/${key}` : '');
const setVersion = () => db.prepare('INSERT INTO settings(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
  .run(VERSION_KEY, String(catalog.version || ''));

function syncCategories() {
  const get = db.prepare('SELECT id FROM categories WHERE slug = ?');
  const ins = db.prepare('INSERT INTO categories(slug, name, sort) VALUES (?, ?, ?)');
  const upd = db.prepare('UPDATE categories SET name = ?, sort = ? WHERE id = ?');
  db.prepare('UPDATE categories SET sort = sort + 1000 WHERE sort < 1000').run(); // nhóm cũ xuống cuối
  const catId = {};
  catalog.categories.forEach(([slug, name], i) => {
    const row = get.get(slug);
    if (row) { upd.run(name, i, row.id); catId[slug] = row.id; } else catId[slug] = Number(ins.run(slug, name, i).lastInsertRowid);
  });
  return catId;
}

function writeItems(catId) {
  const date = todayVN();
  const now = new Date().toISOString();
  const upsert = upsertPriceStmt();
  const byCode = db.prepare('SELECT id, image FROM products WHERE code = ?');
  const slugTaken = db.prepare('SELECT 1 FROM products WHERE slug = ?');
  const ins = db.prepare(`INSERT INTO products(code, slug, name, category_id, unit, origin, note, sort, image, featured, active)
    VALUES (?, ?, ?, ?, ?, '', ?, ?, ?, ?, 1)`);
  const upd = db.prepare('UPDATE products SET name = ?, category_id = ?, unit = ?, note = ?, sort = ?, image = ?, active = 1 WHERE id = ?');
  const codes = catalog.items.map((it) => it.code);
  db.prepare(`UPDATE products SET active = 0, featured = 0 WHERE code NOT IN (${codes.map(() => '?').join(',')})`).run(...codes);
  catalog.items.forEach((it, i) => {
    const img = imagePath(it.image);
    const old = byCode.get(it.code);
    let pid;
    if (old) {
      const keep = old.image && !old.image.startsWith('/img/sp/'); // ảnh admin tải lên
      upd.run(it.name, catId[it.category], it.unit, it.note || '', i, keep ? old.image : img, old.id);
      pid = old.id;
    } else {
      const base = slugify(it.name); let slug = base; let n = 2;
      while (slugTaken.get(slug)) slug = `${base}-${n++}`;
      pid = Number(ins.run(it.code, slug, it.name, catId[it.category], it.unit, it.note || '', i, img,
        FEATURED.includes(it.name) ? 1 : 0).lastInsertRowid);
    }
    if (it.price) upsert.run(pid, date, it.price, null, now);
  });
}

function seed({ reset = false } = {}) {
  const count = db.prepare('SELECT COUNT(*) AS n FROM products').get().n;
  if (count > 0 && !reset) {
    const cur = db.prepare('SELECT value FROM settings WHERE key = ?').get(VERSION_KEY);
    if (!catalog.version || (cur && cur.value === catalog.version)) {
      tx(() => { syncCategories(); }); // danh mục mới (chưa có mặt hàng) vẫn được thêm, giá không bị đụng
      return false;
    }
    tx(() => { writeItems(syncCategories()); setVersion(); });
    return true;
  }
  tx(() => {
    if (reset) db.exec('DELETE FROM prices; DELETE FROM products; DELETE FROM categories;');
    writeItems(syncCategories());
    setVersion();
  });
  return true;
}

module.exports = { seed };

if (require.main === module) {
  const reset = process.argv.includes('--reset');
  seed({ reset });
  console.log(reset ? `Đã nạp lại ${catalog.items.length} mặt hàng từ ${catalog.source}.` : 'Đã kiểm tra dữ liệu.');
}
