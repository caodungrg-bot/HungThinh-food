'use strict';
// Đọc file báo giá Excel -> src/data/catalog.json (danh sách mặt hàng + giá + từ khóa ảnh)
// Cách dùng: node scripts/build-catalog.js "BÁO GIÁ RAU HƯNG THỊNH FOOD.xlsx"
const fs = require('node:fs');
const path = require('node:path');
const ExcelJS = require('exceljs');
const { CATEGORIES, MAP } = require('./catalog-map');
const { slugify, parseMoney } = require('../src/util');

const file = process.argv[2] || 'BÁO GIÁ RAU HƯNG THỊNH FOOD.xlsx';

function val(c) {
  const v = c && c.value;
  if (v && typeof v === 'object') return v.result ?? v.text ?? (v.richText ? v.richText.map((t) => t.text).join('') : null);
  return v;
}

function rowsOf(ws) {
  const out = []; let header = false;
  ws.eachRow((row) => {
    const name = String(val(row.getCell(2)) ?? '').trim();
    if (!header) { if (/^tên hàng/i.test(name)) header = true; return; }
    if (!name) return;
    out.push({ name, unit: String(val(row.getCell(3)) ?? '').trim() || 'kg', price: parseMoney(val(row.getCell(4))) });
  });
  return out;
}

(async () => {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(file);
  const sheets = wb.worksheets;
  // Sheet "Tổng hợp" chưa có nhóm Đậu hũ bánh bún -> gộp thêm sheet đó
  const all = [...rowsOf(sheets[0])];
  const tofu = sheets.find((s) => /đậu hũ/i.test(s.name));
  if (tofu) for (const r of rowsOf(tofu)) if (!all.some((a) => a.name === r.name && a.unit === r.unit)) all.push(r);

  const missing = [];
  const seen = new Map();
  const items = [];
  all.forEach((r) => {
    const m = MAP[r.name];
    if (!m) { missing.push(r.name); return; }
    let name = r.name.replace(/\bLOẠI\b/g, 'loại');
    const k = `${name}|${r.unit}`;
    if (seen.has(k)) name = `${name} (loại khác)`;
    seen.set(k, true);
    items.push({ name, unit: r.unit, price: r.price, category: m[0], query: m[1], image: slugify(m[1]) });
  });
  items.forEach((it, i) => { it.code = 'HT' + String(i + 1).padStart(3, '0'); });
  const outFile = path.join(__dirname, '..', 'src', 'data', 'catalog.json');
  fs.writeFileSync(outFile, JSON.stringify({ source: path.basename(file), categories: CATEGORIES, items }, null, 1));
  const counts = {};
  items.forEach((i) => { counts[i.category] = (counts[i.category] || 0) + 1; });
  console.log('Mặt hàng:', items.length, 'Ảnh khác nhau:', new Set(items.map((i) => i.image)).size);
  console.log('Theo nhóm:', counts);
  console.log('Không có giá:', items.filter((i) => !i.price).map((i) => i.name));
  if (missing.length) console.log('CHƯA ÁNH XẠ:', missing);
})();
