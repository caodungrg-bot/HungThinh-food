'use strict';
// Tiện ích ngày giờ (múi giờ Việt Nam) và định dạng tiền.
const TZ = 'Asia/Ho_Chi_Minh';

function todayVN(d = new Date()) {
  // YYYY-MM-DD theo giờ Việt Nam
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

function isISODate(s) {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + 'T00:00:00Z'));
}

function addDays(iso, n) {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const WEEKDAYS = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];

function fmtDate(iso, { weekday = false, year = true } = {}) {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-');
  const wd = WEEKDAYS[new Date(iso.slice(0, 10) + 'T00:00:00Z').getUTCDay()];
  return (weekday ? wd + ', ' : '') + `${d}/${m}` + (year ? `/${y}` : '');
}

function fmtTime(isoDateTime) {
  if (!isoDateTime) return '';
  return new Intl.DateTimeFormat('vi-VN', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(isoDateTime));
}

function fmtMoney(n) {
  if (n === null || n === undefined || n === '') return '';
  return Math.round(Number(n)).toLocaleString('vi-VN');
}

function slugify(s) {
  return String(s)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd').replace(/Đ/g, 'd')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

// Chuyển "18.000", "18,000", "18000đ", 18000 -> 18000 ; rỗng -> null
function parseMoney(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return Number.isFinite(v) && v >= 0 ? Math.round(v) : null;
  const s = String(v).replace(/[^\d]/g, '');
  if (!s) return null;
  const n = parseInt(s, 10);
  return Number.isFinite(n) ? n : null;
}

// Ảnh mặt hàng lưu dạng tiền tố, ví dụ "/img/sp/tomatoes" -> "/img/sp/tomatoes-s.webp"
// Đổi IMG_V mỗi khi thay hàng loạt ảnh cùng tên, để trình duyệt tải bản mới thay vì bản đã lưu
const IMG_V = 'ai1';
const ver = (p) => (p.startsWith('/img/') ? `${p}?v=${IMG_V}` : p);
function img(prefix, size = 'm') {
  return prefix ? ver(`${prefix}-${size}.webp`) : '';
}

// srcset cho ảnh danh sách: thêm bản -s2 (720px) nếu có, để màn hình điện thoại sắc nét không bị vỡ ảnh
const _fs = require('node:fs');
const _path = require('node:path');
const _seen = new Map();
function srcset(prefix) {
  if (!prefix) return '';
  if (!_seen.has(prefix)) {
    const file = prefix.startsWith('/uploads/')
      ? _path.join(_path.resolve(process.env.DATA_DIR || _path.join(__dirname, '..', 'data')), 'uploads', prefix.slice(9) + '-s2.webp')
      : _path.join(__dirname, '..', 'public', prefix + '-s2.webp');
    _seen.set(prefix, _fs.existsSync(file));
  }
  return _seen.get(prefix) ? `${ver(prefix + '-s.webp')} 360w, ${ver(prefix + '-s2.webp')} 720w` : '';
}

// Miễn phí vận chuyển theo tổng số kg (chỉ cộng các mặt hàng tính theo kg)
function freeKg(site) { const n = Number(String((site && site.freeship_kg) || '').replace(',', '.')); return n > 0 ? n : 30; }
function shipInfo(items, site) {
  const min = freeKg(site);
  const kg = Math.round((items || []).reduce((t, it) => t + (String(it.unit).trim().toLowerCase() === 'kg' ? Number(it.qty) || 0 : 0), 0) * 100) / 100;
  return { min, kg, free: kg >= min, need: Math.max(0, Math.round((min - kg) * 100) / 100) };
}

// Nội dung đơn hàng dạng tin nhắn (gửi Zalo, sao chép trong trang quản trị)
function orderText(o, site, title = 'ĐƠN HÀNG') {
  const q = (n) => String(Math.round(n * 100) / 100).replace('.', ',');
  const lines = [`${title} ${o.code}`];
  if (o.created_at) lines.push(`Đặt lúc: ${fmtTime(o.created_at)}, ${fmtDate(todayVN(new Date(o.created_at)))}`);
  lines.push(`Khách: ${o.name} - ${o.phone}`);
  if (o.address) lines.push(`Giao đến: ${o.address}`);
  lines.push('');
  o.items.forEach((it, i) => {
    lines.push(`${i + 1}. ${it.name}: ${q(it.qty)} ${it.unit}` + (it.price ? ` x ${fmtMoney(it.price)} đ = ${fmtMoney(Math.round(it.price * it.qty))} đ` : ' (giá liên hệ)'));
  });
  lines.push('', `Tạm tính: ${fmtMoney(o.total)} đ`);
  const s = shipInfo(o.items, site);
  if (s.kg) lines.push(`Tổng khối lượng: ${q(s.kg)} kg`);
  lines.push(s.free ? `Vận chuyển: MIỄN PHÍ (đơn từ ${q(s.min)} kg)` : `Vận chuyển: báo phí khi xác nhận (đơn dưới ${q(s.min)} kg)`);
  if (o.note) lines.push(`Ghi chú: ${o.note}`);
  return lines.join('\n');
}

module.exports = { orderText, freeKg, shipInfo, srcset, img, TZ, todayVN, isISODate, addDays, fmtDate, fmtTime, fmtMoney, slugify, parseMoney };
