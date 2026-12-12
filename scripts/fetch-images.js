'use strict';
// Tải ảnh đã chọn từ Wikimedia Commons, tạo 2 cỡ webp vào public/img/sp, ghi src/data/image-credits.json
// Chọn ảnh khác cho một từ khóa: sửa scripts/image-picks.json, ví dụ { "tofu": 2 } (số thứ tự ứng viên, bắt đầu từ 0; -1 = không dùng ảnh)
// Cách dùng: node scripts/fetch-images.js <thư-mục-tạm-chứa-ảnh-gốc> [--force]
const fs = require('node:fs');
const path = require('node:path');
const { makeVariants, removeVariants } = require('../src/images');

const RAW = process.argv[2];
if (!RAW) { console.error('Thiếu thư mục tạm cho ảnh gốc'); process.exit(1); }
const force = process.argv.includes('--force');
fs.mkdirSync(RAW, { recursive: true });
const cands = require('./image-candidates.json');
const picksFile = path.join(__dirname, 'image-picks.json');
const picks = fs.existsSync(picksFile) ? JSON.parse(fs.readFileSync(picksFile, 'utf8')) : {};
const OUT = path.join(__dirname, '..', 'public', 'img', 'sp');
const creditsFile = path.join(__dirname, '..', 'src', 'data', 'image-credits.json');
const credits = fs.existsSync(creditsFile) ? JSON.parse(fs.readFileSync(creditsFile, 'utf8')) : {};
// Ảnh gốc nhỏ hơn 1000px được API trả về nguyên bản: đổi sang đường dẫn thumbnail chuẩn 960px
function thumbUrl(u) {
  const m = u.match(/^(https:\/\/upload\.wikimedia\.org\/wikipedia\/commons)\/(\w\/\w\w)\/([^?]+)\?.*thumbnail_unscaled/);
  return m ? `${m[1]}/thumb/${m[2]}/${m[3]}/960px-${m[3]}` : u;
}
const UA = { 'User-Agent': 'produce-image-fetcher/1.0 (one-off script)' };

(async () => {
  let done = 0; const fail = [];
  // chỉ xử lý ảnh còn dùng trong danh mục hiện tại; bỏ ảnh, ghi công của từ khóa cũ
  const used = new Set(require('../src/data/catalog.json').items.map((i) => i.image));
  for (const k of Object.keys(credits)) if (!used.has(k)) { delete credits[k]; removeVariants(path.join(OUT, k)); }
  for (const [key, v] of Object.entries(cands)) {
    if (!used.has(key)) continue;
    const idx = picks[key] ?? 0;
    const out = path.join(OUT, key);
    if (idx < 0 || !v.candidates[idx]) {
      fs.rmSync(`${out}-s.webp`, { force: true }); fs.rmSync(`${out}-m.webp`, { force: true }); delete credits[key];
      continue;
    }
    const c = v.candidates[idx];
    if (!force && credits[key] && credits[key].title === c.title && fs.existsSync(`${out}-m.webp`)) continue;
    const rawFile = path.join(RAW, `${key}.jpg`);
    try {
      let buf;
      for (let attempt = 0; ; attempt++) {
        const r = await fetch(thumbUrl(c.thumb), { headers: UA });
        if (r.ok && /image/.test(r.headers.get('content-type') || '')) { buf = Buffer.from(await r.arrayBuffer()); break; }
        if (attempt >= 4) throw new Error('HTTP ' + r.status);
        await new Promise((res) => setTimeout(res, 10000 * (attempt + 1)));
      }
      fs.writeFileSync(rawFile, buf);
      await makeVariants(rawFile, out);
      credits[key] = { title: c.title, artist: c.artist, license: c.license, licenseUrl: c.licenseUrl || '', page: c.page };
      done++;
      if (done % 10 === 0) { console.log('đã tải', done); fs.writeFileSync(creditsFile, JSON.stringify(credits, null, 1)); }
    } catch (e) { fail.push(`${key}: ${e.message}`); }
    await new Promise((res) => setTimeout(res, 1200));
  }
  fs.writeFileSync(creditsFile, JSON.stringify(credits, null, 1));
  console.log('Xong. Tải mới:', done, 'Lỗi:', fail);
})();
