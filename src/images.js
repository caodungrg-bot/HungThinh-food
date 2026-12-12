'use strict';
// Xử lý ảnh mặt hàng: tạo 2 cỡ webp (-s 360x270 cho danh sách, -m 900x675 cho trang chi tiết)
const path = require('node:path');
const fs = require('node:fs');

let sharp = null;
try { sharp = require('sharp'); } catch { sharp = null; }

const SIZES = { s: [360, 270, 72], m: [900, 675, 78] };

async function makeVariants(input, outPrefixFile) {
  if (!sharp) throw new Error('Máy chủ chưa cài được thư viện xử lý ảnh (sharp).');
  fs.mkdirSync(path.dirname(outPrefixFile), { recursive: true });
  for (const [k, [w, h, q]] of Object.entries(SIZES)) {
    await sharp(input, { failOn: 'error' }).rotate().resize(w, h, { fit: 'cover', position: 'attention' })
      .webp({ quality: q }).toFile(`${outPrefixFile}-${k}.webp`);
  }
}

// Ảnh slider đầu trang: -l 1920x760 (máy tính), -p 900x1000 (điện thoại)
const SLIDE_SIZES = { l: [1920, 760, 76], p: [900, 1000, 74] };
async function makeSlide(input, outPrefixFile) {
  if (!sharp) throw new Error('Máy chủ chưa cài được thư viện xử lý ảnh (sharp).');
  for (const [k, [w, h, q]] of Object.entries(SLIDE_SIZES)) {
    await sharp(input, { failOn: 'error' }).rotate().resize(w, h, { fit: 'cover', position: 'attention' })
      .webp({ quality: q }).toFile(`${outPrefixFile}-${k}.webp`);
  }
}
function removeSlide(outPrefixFile) {
  for (const k of Object.keys(SLIDE_SIZES)) fs.rmSync(`${outPrefixFile}-${k}.webp`, { force: true });
}

function removeVariants(outPrefixFile) {
  for (const k of Object.keys(SIZES)) fs.rmSync(`${outPrefixFile}-${k}.webp`, { force: true });
}

module.exports = { makeVariants, removeVariants, makeSlide, removeSlide, available: () => !!sharp };
