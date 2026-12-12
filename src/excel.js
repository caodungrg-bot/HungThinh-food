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

module.exports = { priceWorkbook, templateWorkbook, parsePriceFile, norm };
