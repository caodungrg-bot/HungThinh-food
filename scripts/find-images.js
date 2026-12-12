'use strict';
// Tìm ảnh chụp thật (giấy phép tự do) trên Wikimedia Commons cho mỗi từ khóa trong catalog.json
// Kết quả: scripts/image-candidates.json (chỉ siêu dữ liệu, chưa tải ảnh)
const fs = require('node:fs');
const path = require('node:path');
const catalog = require('../src/data/catalog.json');

const UA = { 'User-Agent': 'produce-image-fetcher/1.0 (one-off script)' };
const OK_LICENSE = /^(cc0|public domain|pd|cc by(-sa)? \d)/i;
const BAD_TITLE = /herbar|drawing|illustration|diagram|map|stamp|logo|label|botanical|engraving|painting|\.tif|sketch|plate|kohler|museum|specimen|chart|poster/i;
const outFile = path.join(__dirname, 'image-candidates.json');
const prev = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, 'utf8')) : {};

const keys = [...new Map(catalog.items.map((i) => [i.image, i.query])).entries()];
const strip = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

async function search(q) {
  const url = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=14'
    + '&gsrsearch=' + encodeURIComponent(q + ' filetype:bitmap')
    + '&prop=imageinfo&iiprop=url|extmetadata|size|mime&iiurlwidth=1000';
  let j;
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(url, { headers: UA });
    const text = await r.text();
    try { j = JSON.parse(text); break; } catch {
      if (attempt >= 5) throw new Error('bị giới hạn tốc độ: ' + text.slice(0, 60));
      await new Promise((res) => setTimeout(res, 15000 * (attempt + 1)));
    }
  }
  const pages = Object.values((j.query && j.query.pages) || {}).sort((a, b) => a.index - b.index);
  return pages.map((p) => {
    const i = p.imageinfo && p.imageinfo[0]; if (!i) return null;
    const m = i.extmetadata || {};
    return {
      title: p.title, mime: i.mime, w: i.width, h: i.height, thumb: i.thumburl, page: i.descriptionurl,
      license: strip(m.LicenseShortName && m.LicenseShortName.value), licenseUrl: m.LicenseUrl && m.LicenseUrl.value,
      artist: strip(m.Artist && m.Artist.value).slice(0, 120),
    };
  }).filter((c) => c && c.mime === 'image/jpeg' && c.w >= 600 && c.h >= 400 && OK_LICENSE.test(c.license) && !BAD_TITLE.test(c.title)).slice(0, 6);
}

(async () => {
  const out = { ...prev };
  let i = 0;
  for (const [key, q] of keys) {
    i++;
    if (out[key] && out[key].query === q && out[key].candidates.length) continue;
    try { out[key] = { query: q, candidates: await search(q) }; }
    catch (e) { console.log('lỗi', key, e.message); }
    if (i % 20 === 0) { console.log(i, '/', keys.length); fs.writeFileSync(outFile, JSON.stringify(out, null, 1)); }
    await new Promise((r) => setTimeout(r, 2000));
  }
  fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
  const empty = Object.entries(out).filter(([, v]) => !v.candidates.length).map(([k]) => k);
  console.log('Xong', Object.keys(out).length, 'từ khóa. Không có ảnh:', empty);
})();
