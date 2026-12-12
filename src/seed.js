'use strict';
// Dữ liệu mẫu: 6 danh mục, ~66 mặt hàng, lịch sử giá 90 ngày (tự động tạo nếu DB trống).
const { db, tx, upsertPriceStmt } = require('./db');
const { todayVN, addDays, slugify } = require('./util');

const CATEGORIES = [
  ['rau-la', 'Rau lá'],
  ['cu', 'Củ'],
  ['rau-an-qua', 'Rau ăn quả'],
  ['nam', 'Nấm'],
  ['gia-vi', 'Gia vị & rau thơm'],
  ['trai-cay', 'Trái cây'],
];

// [danh mục, tên, đơn vị, giá sỉ gốc, nơi trồng]
const PRODUCTS = [
  ['rau-la', 'Cải ngọt', 'kg', 14000, 'Củ Chi'],
  ['rau-la', 'Cải thìa', 'kg', 16000, 'Củ Chi'],
  ['rau-la', 'Cải bẹ xanh', 'kg', 15000, 'Hóc Môn'],
  ['rau-la', 'Rau muống', 'kg', 12000, 'Hóc Môn'],
  ['rau-la', 'Mồng tơi', 'kg', 13000, 'Củ Chi'],
  ['rau-la', 'Rau dền', 'kg', 14000, 'Củ Chi'],
  ['rau-la', 'Rau ngót', 'kg', 18000, 'Long An'],
  ['rau-la', 'Xà lách lô lô xanh', 'kg', 35000, 'Đà Lạt'],
  ['rau-la', 'Xà lách búp Mỹ', 'kg', 30000, 'Đà Lạt'],
  ['rau-la', 'Bắp cải trắng', 'kg', 11000, 'Đà Lạt'],
  ['rau-la', 'Bắp cải tím', 'kg', 22000, 'Đà Lạt'],
  ['rau-la', 'Cải thảo', 'kg', 12000, 'Đà Lạt'],
  ['rau-la', 'Súp lơ xanh', 'kg', 38000, 'Đà Lạt'],
  ['rau-la', 'Súp lơ trắng', 'kg', 32000, 'Đà Lạt'],
  ['rau-la', 'Cải bó xôi', 'kg', 40000, 'Đà Lạt'],
  ['cu', 'Khoai tây Đà Lạt', 'kg', 22000, 'Đà Lạt'],
  ['cu', 'Cà rốt', 'kg', 15000, 'Đà Lạt'],
  ['cu', 'Củ cải trắng', 'kg', 10000, 'Đà Lạt'],
  ['cu', 'Hành tây', 'kg', 18000, 'Đà Lạt'],
  ['cu', 'Khoai lang mật', 'kg', 25000, 'Lâm Đồng'],
  ['cu', 'Khoai môn', 'kg', 30000, 'Tây Ninh'],
  ['cu', 'Củ dền', 'kg', 20000, 'Đà Lạt'],
  ['cu', 'Su hào', 'kg', 16000, 'Đà Lạt'],
  ['cu', 'Bí đỏ hồ lô', 'kg', 14000, 'Lâm Đồng'],
  ['cu', 'Khoai mì', 'kg', 12000, 'Tây Ninh'],
  ['rau-an-qua', 'Cà chua', 'kg', 20000, 'Đà Lạt'],
  ['rau-an-qua', 'Dưa leo', 'kg', 12000, 'Tiền Giang'],
  ['rau-an-qua', 'Bí xanh', 'kg', 11000, 'Lâm Đồng'],
  ['rau-an-qua', 'Mướp hương', 'kg', 16000, 'Củ Chi'],
  ['rau-an-qua', 'Khổ qua', 'kg', 18000, 'Tiền Giang'],
  ['rau-an-qua', 'Đậu cô ve', 'kg', 25000, 'Đà Lạt'],
  ['rau-an-qua', 'Đậu bắp', 'kg', 20000, 'Long An'],
  ['rau-an-qua', 'Ớt chuông đỏ', 'kg', 55000, 'Đà Lạt'],
  ['rau-an-qua', 'Ớt chuông xanh', 'kg', 40000, 'Đà Lạt'],
  ['rau-an-qua', 'Bầu', 'kg', 10000, 'Tiền Giang'],
  ['rau-an-qua', 'Cà tím', 'kg', 14000, 'Long An'],
  ['rau-an-qua', 'Bắp Mỹ', 'trái', 6000, 'Đồng Nai'],
  ['nam', 'Nấm rơm', 'kg', 90000, 'Đồng Tháp'],
  ['nam', 'Nấm bào ngư', 'kg', 45000, 'Đồng Nai'],
  ['nam', 'Nấm kim châm', 'gói 150 g', 8000, 'Nhập khẩu'],
  ['nam', 'Nấm đùi gà', 'kg', 70000, 'Lâm Đồng'],
  ['nam', 'Nấm đông cô tươi', 'kg', 110000, 'Lâm Đồng'],
  ['gia-vi', 'Hành lá', 'kg', 30000, 'Củ Chi'],
  ['gia-vi', 'Ngò rí', 'kg', 45000, 'Hóc Môn'],
  ['gia-vi', 'Tỏi ta', 'kg', 45000, 'Ninh Thuận'],
  ['gia-vi', 'Hành tím Vĩnh Châu', 'kg', 40000, 'Sóc Trăng'],
  ['gia-vi', 'Gừng', 'kg', 35000, 'Lâm Đồng'],
  ['gia-vi', 'Sả cây', 'kg', 15000, 'Củ Chi'],
  ['gia-vi', 'Ớt hiểm', 'kg', 60000, 'Tiền Giang'],
  ['gia-vi', 'Chanh không hạt', 'kg', 18000, 'Long An'],
  ['gia-vi', 'Rau răm', 'kg', 40000, 'Hóc Môn'],
  ['gia-vi', 'Húng quế', 'kg', 35000, 'Hóc Môn'],
  ['gia-vi', 'Tía tô', 'kg', 35000, 'Hóc Môn'],
  ['gia-vi', 'Riềng', 'kg', 25000, 'Lâm Đồng'],
  ['trai-cay', 'Xoài cát Hòa Lộc', 'kg', 65000, 'Tiền Giang'],
  ['trai-cay', 'Bưởi da xanh', 'kg', 45000, 'Bến Tre'],
  ['trai-cay', 'Cam sành', 'kg', 22000, 'Vĩnh Long'],
  ['trai-cay', 'Thanh long ruột đỏ', 'kg', 30000, 'Long An'],
  ['trai-cay', 'Dưa hấu', 'kg', 12000, 'Long An'],
  ['trai-cay', 'Chuối già Nam Mỹ', 'kg', 18000, 'Đồng Nai'],
  ['trai-cay', 'Đu đủ ruột đỏ', 'kg', 15000, 'Tiền Giang'],
  ['trai-cay', 'Ổi lê', 'kg', 18000, 'Tiền Giang'],
  ['trai-cay', 'Sầu riêng Ri6', 'kg', 95000, 'Bến Tre'],
  ['trai-cay', 'Mít Thái', 'kg', 25000, 'Tiền Giang'],
  ['trai-cay', 'Măng cụt', 'kg', 60000, 'Bình Dương'],
];

// PRNG cố định để dữ liệu mẫu giống nhau mỗi lần tạo
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roundTo(n, step) { return Math.max(step, Math.round(n / step) * step); }

function seed({ reset = false, days = 90 } = {}) {
  const count = db.prepare('SELECT COUNT(*) AS n FROM products').get().n;
  if (count > 0 && !reset) return false;
  const rand = mulberry32(20261212);
  tx(() => {
    if (reset) db.exec('DELETE FROM prices; DELETE FROM products; DELETE FROM categories;');
    const insCat = db.prepare('INSERT INTO categories(slug, name, sort) VALUES (?, ?, ?)');
    const catId = {};
    CATEGORIES.forEach(([slug, name], i) => { catId[slug] = Number(insCat.run(slug, name, i).lastInsertRowid); });

    const insP = db.prepare(`INSERT INTO products(code, slug, name, category_id, unit, origin, sort) VALUES (?, ?, ?, ?, ?, ?, ?)`);
    const upsert = upsertPriceStmt();
    const today = todayVN();
    PRODUCTS.forEach(([cat, name, unit, base, origin], i) => {
      const code = 'HT' + String(i + 1).padStart(3, '0');
      const pid = Number(insP.run(code, slugify(name), name, catId[cat], unit, origin, i).lastInsertRowid);
      const step = base >= 50000 ? 1000 : 500;
      let p = base * (0.85 + rand() * 0.3);
      for (let d = days - 1; d >= 0; d--) {
        const date = addDays(today, -d);
        // biến động ngày: phần lớn đứng giá, thỉnh thoảng nhảy mạnh
        const r = rand();
        if (r > 0.45) p *= 1 + (rand() - 0.5) * (r > 0.92 ? 0.22 : 0.08);
        p = Math.min(base * 1.6, Math.max(base * 0.6, p));
        const w = roundTo(p, step);
        const retail = roundTo(w * 1.25, 1000);
        upsert.run(pid, date, w, retail, `${addDays(date, -1)}T21:${String(10 + Math.floor(rand() * 40)).padStart(2, '0')}:00.000Z`);
      }
    });
  });
  return true;
}

module.exports = { seed };

if (require.main === module) {
  const reset = process.argv.includes('--reset');
  seed({ reset });
  console.log(reset ? 'Đã tạo lại dữ liệu mẫu.' : 'Đã kiểm tra dữ liệu mẫu.');
}
