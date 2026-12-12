'use strict';
// Nạp danh mục, mặt hàng và đơn giá từ src/data/catalog.json (tạo từ file báo giá Excel).
// Tự chạy khi CSDL trống. `npm run seed` xóa và nạp lại mặt hàng + giá (giữ liên hệ và cài đặt).
const fs = require('node:fs');
const path = require('node:path');
const { db, tx, upsertPriceStmt } = require('./db');
const { todayVN, slugify } = require('./util');

const catalog = require('./data/catalog.json');
const IMG_DIR = path.join(__dirname, '..', 'public', 'img', 'sp');

// Mặt hàng hiện ở trang chủ lúc đầu (sửa được trong admin)
const FEATURED = ['Cải ngọt Đà Lạt loại 1', 'Rau muống có lá', 'Cà chua Đà Lạt', 'Khoai tây Đà Lạt loại 1', 'Hành lá không rễ',
  'Dưa leo loại 1', 'Cà rốt loại 1', 'Bắp cải trắng', 'Ớt hiểm đỏ', 'Xoài cát Hòa Lộc', 'Bưởi da xanh', 'Trứng gà'];

function seed({ reset = false } = {}) {
  const count = db.prepare('SELECT COUNT(*) AS n FROM products').get().n;
  if (count > 0 && !reset) return false;
  const date = todayVN();
  const now = new Date().toISOString();
  tx(() => {
    if (reset) db.exec('DELETE FROM prices; DELETE FROM products; DELETE FROM categories;');
    const insCat = db.prepare('INSERT INTO categories(slug, name, sort) VALUES (?, ?, ?)');
    const catId = {};
    catalog.categories.forEach(([slug, name], i) => { catId[slug] = Number(insCat.run(slug, name, i).lastInsertRowid); });
    const insP = db.prepare(`INSERT INTO products(code, slug, name, category_id, unit, origin, sort, image, featured)
      VALUES (?, ?, ?, ?, ?, '', ?, ?, ?)`);
    const upsert = upsertPriceStmt();
    const slugs = new Set();
    catalog.items.forEach((it, i) => {
      let slug = slugify(it.name); let n = 2;
      if (slugs.has(slug)) { while (slugs.has(`${slug}-${n}`)) n++; slug = `${slug}-${n}`; }
      slugs.add(slug);
      const hasImg = fs.existsSync(path.join(IMG_DIR, `${it.image}-m.webp`));
      const pid = Number(insP.run(it.code, slug, it.name, catId[it.category], it.unit, i,
        hasImg ? `/img/sp/${it.image}` : '', FEATURED.includes(it.name) ? 1 : 0).lastInsertRowid);
      if (it.price) upsert.run(pid, date, it.price, null, now);
    });
  });
  return true;
}

module.exports = { seed };

if (require.main === module) {
  const reset = process.argv.includes('--reset');
  seed({ reset });
  console.log(reset ? `Đã nạp lại ${catalog.items.length} mặt hàng từ ${catalog.source}.` : 'Đã kiểm tra dữ liệu.');
}
