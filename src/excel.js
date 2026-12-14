'use strict';
const ExcelJS = require('exceljs');
const { fmtDate, parseMoney } = require('./util');

const HEADERS = ['Mã', 'Tên mặt hàng', 'Danh mục', 'Đơn vị', 'Đơn giá (đ)', 'Giá lẻ (đ)'];

function styleHeader(row) {
  row.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1D46A8' } };
  row.alignment = { vertical: 'middle' };
  row.height = 22;
}

/** Bảng giá cho khách tải về (công khai) */
function priceWorkbook(rows, date, site) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'HUNG THINH FOOD';
  const ws = wb.addWorksheet('Bảng giá');
  ws.addRow([`HUNG THINH FOOD - Bảng giá ngày ${fmtDate(date)}`]).font = { bold: true, size: 14 };
  ws.addRow([`Điện thoại/Zalo: ${site.phone} - ${site.address}`]);
  ws.addRow([site.wholesale_note]);
  ws.addRow([]);
  styleHeader(ws.addRow(HEADERS));
  for (const r of rows) ws.addRow([r.code, r.name, r.category_name, r.unit, r.wholesale, r.retail]);
  ws.columns = [{ width: 9 }, { width: 28 }, { width: 20 }, { width: 12 }, { width: 14 }, { width: 14 }];
  ws.getColumn(5).numFmt = '#,##0'; ws.getColumn(6).numFmt = '#,##0';
  return wb;
}

/** File mẫu để admin điền giá rồi tải lên */
function templateWorkbook(rows, date) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Nhap gia');
  styleHeader(ws.addRow(HEADERS));
  for (const r of rows) ws.addRow([r.code, r.name, r.category_name, r.unit, r.wholesale, r.retail]);
  ws.columns = [{ width: 9 }, { width: 28 }, { width: 20 }, { width: 12 }, { width: 14 }, { width: 14 }];
  ws.getColumn(5).numFmt = '#,##0'; ws.getColumn(6).numFmt = '#,##0';
  ws.views = [{ state: 'frozen', ySplit: 1 }];
  const note = wb.addWorksheet('Huong dan');
  note.addRow([`Giá trong file được lấy từ ngày ${fmtDate(date)}.`]);
  note.addRow(['Chỉ sửa cột "Đơn giá (đ)" (và "Giá lẻ (đ)" nếu có). Giữ nguyên cột "Mã" để hệ thống nhận đúng mặt hàng.']);
  note.addRow(['Để trống đơn giá nếu hôm nay không bán mặt hàng đó. Có thể gõ 18000 hoặc 18.000.']);
  note.getColumn(1).width = 100;
  return wb;
}

// ---------- File Excel đơn hàng (cho chủ cửa hàng) ----------
const TZ = 'Asia/Ho_Chi_Minh';
const fmtDT = (iso) => new Intl.DateTimeFormat('vi-VN', { timeZone: TZ, hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric', hour12: false }).format(new Date(iso));
const ORDER_COLS = ['STT', 'Mã hàng', 'Tên mặt hàng', 'Đơn vị', 'Số lượng', 'Đơn giá (đ)', 'Thành tiền (đ)'];

function orderSheet(wb, o, site, sheetName) {
  const ws = wb.addWorksheet(sheetName);
  ws.addRow([`ĐƠN HÀNG ${o.code}`]).font = { bold: true, size: 14 };
  ws.addRow([`${site.company} - ĐT/Zalo: ${site.phone}`]);
  ws.addRow([]);
  [['Thời gian đặt', fmtDT(o.created_at)], ['Khách hàng', o.name], ['Số điện thoại', o.phone], ['Địa chỉ giao', o.address || ''], ['Ghi chú', o.note || '']]
    .forEach((r) => { const row = ws.addRow(r); row.getCell(1).font = { bold: true }; ws.mergeCells(row.number, 2, row.number, 7); });
  ws.addRow([]);
  styleHeader(ws.addRow(ORDER_COLS));
  const first = ws.rowCount + 1;
  o.items.forEach((it, i) => {
    const row = ws.addRow([i + 1, it.code, it.name, it.unit, it.qty, it.price ?? null, null]);
    const r = row.number;
    row.getCell(7).value = it.price ? { formula: `E${r}*F${r}`, result: Math.round(it.qty * it.price) } : 'Liên hệ';
    if (!it.price) row.getCell(6).value = 'Liên hệ';
  });
  const last = ws.rowCount;
  const tot = ws.addRow(['', '', 'Tạm tính', '', '', '', { formula: `SUM(G${first}:G${last})`, result: o.total }]);
  tot.font = { bold: true };
  ws.addRow([]);
  ws.addRow(['Giá theo bảng giá trên website lúc khách đặt; giá chốt theo xác nhận khi giao hàng.']).font = { italic: true, color: { argb: 'FF5B695F' } };
  ws.columns = [{ width: 14 }, { width: 11 }, { width: 32 }, { width: 10 }, { width: 11 }, { width: 14 }, { width: 16 }];
  ws.getColumn(5).numFmt = '#,##0.##'; ws.getColumn(6).numFmt = '#,##0'; ws.getColumn(7).numFmt = '#,##0';
  return ws;
}

/** Một đơn -> 1 trang tính. Nhiều đơn -> trang Tổng hợp hàng cần mua + Danh sách + mỗi đơn 1 trang. */
function ordersWorkbook(list, site, label) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'HUNG THINH FOOD';
  if (list.length === 1) { orderSheet(wb, list[0], site, list[0].code); return wb; }

  const sum = wb.addWorksheet('Tổng hợp hàng');
  sum.addRow([`TỔNG HỢP HÀNG CẦN CHUẨN BỊ - ${label}`]).font = { bold: true, size: 14 };
  sum.addRow([`${list.length} đơn hàng`]);
  sum.addRow([]);
  styleHeader(sum.addRow(['Mã hàng', 'Tên mặt hàng', 'Đơn vị', 'Tổng số lượng', 'Số đơn']));
  const agg = new Map();
  for (const o of list) for (const it of o.items) {
    const k = `${it.code}|${it.unit}`;
    const a = agg.get(k) || { code: it.code, name: it.name, unit: it.unit, qty: 0, n: 0 };
    a.qty += it.qty; a.n++; agg.set(k, a);
  }
  [...agg.values()].sort((a, b) => a.name.localeCompare(b.name, 'vi')).forEach((a) => sum.addRow([a.code, a.name, a.unit, Math.round(a.qty * 100) / 100, a.n]));
  sum.columns = [{ width: 11 }, { width: 32 }, { width: 10 }, { width: 15 }, { width: 9 }];
  sum.getColumn(4).numFmt = '#,##0.##';

  const ls = wb.addWorksheet('Danh sách đơn');
  styleHeader(ls.addRow(['Mã đơn', 'Thời gian', 'Khách hàng', 'Số điện thoại', 'Địa chỉ giao', 'Mặt hàng', 'Số lượng', 'Đơn vị', 'Đơn giá (đ)', 'Thành tiền (đ)', 'Ghi chú', 'Đã xử lý']));
  for (const o of list) for (const it of o.items) {
    ls.addRow([o.code, fmtDT(o.created_at), o.name, o.phone, o.address, it.name, it.qty, it.unit, it.price ?? 'Liên hệ', it.price ? Math.round(it.qty * it.price) : 'Liên hệ', o.note, o.is_done ? 'Rồi' : 'Chưa']);
  }
  ls.columns = [{ width: 15 }, { width: 17 }, { width: 20 }, { width: 14 }, { width: 30 }, { width: 28 }, { width: 10 }, { width: 9 }, { width: 12 }, { width: 14 }, { width: 24 }, { width: 9 }];
  ls.getColumn(7).numFmt = '#,##0.##'; ls.getColumn(9).numFmt = '#,##0'; ls.getColumn(10).numFmt = '#,##0';
  ls.views = [{ state: 'frozen', ySplit: 1 }];
  ls.autoFilter = { from: 'A1', to: 'L1' };

  list.slice(0, 100).forEach((o) => orderSheet(wb, o, site, o.code));
  return wb;
}

function cellValue(c) {
  const v = c && c.value;
  if (v && typeof v === 'object') {
    if ('result' in v) return v.result;
    if ('text' in v) return v.text;
    if (v.richText) return v.richText.map((t) => t.text).join('');
  }
  return v;
}

const norm = (s) => String(s ?? '').trim().toLowerCase().normalize('NFC');

// Đọc CSV thô (giữ nguyên chuỗi như "25.000"), tự nhận dấu phân cách , ; hoặc tab
function parseCSV(text) {
  text = text.replace(/^\uFEFF/, '');
  const first = text.split(/\r?\n/, 1)[0] || '';
  const delim = [';', '\t', ','].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows = []; let row = []; let cell = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === delim) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

/**
 * Đọc file Excel/CSV. Tìm dòng tiêu đề có "mã" hoặc "tên" và "giá sỉ".
 * Trả về [{code, name, wholesale, retail, row}]
 */
async function parsePriceFile(buffer, filename) {
  let grid; // mảng các dòng, mỗi dòng là mảng giá trị (cột bắt đầu từ 0)
  if (/\.csv$/i.test(filename)) {
    grid = parseCSV(buffer.toString('utf8'));
  } else {
    const wb = new ExcelJS.Workbook();
    try { await wb.xlsx.load(buffer); } catch { throw new Error('Không đọc được file. Hãy lưu file dưới dạng .xlsx (Excel Workbook) hoặc .csv.'); }
    const ws = wb.worksheets[0];
    if (!ws) throw new Error('File không có trang tính nào.');
    grid = [];
    ws.eachRow({ includeEmpty: true }, (row, i) => {
      const arr = [];
      row.eachCell({ includeEmpty: true }, (c, col) => { arr[col - 1] = cellValue(c); });
      grid[i - 1] = arr;
    });
  }
  let headerIdx = -1; let cols = {};
  for (let i = 0; i < grid.length && headerIdx < 0; i++) {
    const map = {};
    (grid[i] || []).forEach((v, col) => {
      const t = norm(v);
      if (/^mã/.test(t) || t === 'code') map.code = col;
      else if (/tên/.test(t)) map.name = col;
      else if (/giá\s*sỉ|^giá$|giá bán|đơn giá|wholesale/.test(t)) map.wholesale = col;
      else if (/giá\s*lẻ|retail/.test(t)) map.retail = col;
    });
    if ((map.code !== undefined || map.name !== undefined) && map.wholesale !== undefined) { headerIdx = i; cols = map; }
  }
  if (headerIdx < 0) throw new Error('Không tìm thấy dòng tiêu đề. File cần có cột "Mã" (hoặc "Tên hàng") và cột "Đơn giá".');
  const out = [];
  for (let i = headerIdx + 1; i < grid.length; i++) {
    const r = grid[i] || [];
    const code = cols.code !== undefined ? String(r[cols.code] ?? '').trim() : '';
    const name = cols.name !== undefined ? String(r[cols.name] ?? '').trim() : '';
    if (!code && !name) continue;
    out.push({
      row: i + 1, code, name,
      wholesale: parseMoney(r[cols.wholesale]),
      retail: cols.retail !== undefined ? parseMoney(r[cols.retail]) : undefined,
    });
  }
  return out;
}

module.exports = { ordersWorkbook, priceWorkbook, templateWorkbook, parsePriceFile, norm };
