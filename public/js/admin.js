(function () {
  'use strict';
  var fold = function (s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase(); };
  var digits = function (s) { return String(s || '').replace(/\D/g, ''); };

  // Lọc nhanh bảng
  document.querySelectorAll('[data-filter]').forEach(function (inp) {
    var table = document.querySelector(inp.dataset.filter);
    inp.addEventListener('input', function () {
      var t = fold(inp.value.trim());
      table.querySelectorAll('tbody tr').forEach(function (tr) { tr.hidden = t && fold(tr.dataset.name).indexOf(t) === -1; });
    });
  });

  // Chọn ngày tự chuyển trang
  document.querySelectorAll('[data-autosubmit]').forEach(function (el) { el.addEventListener('change', function () { el.form.submit(); }); });

  // Sao chép mã đơn
  // Cách cũ, chạy được cả khi trình duyệt không cho dùng Clipboard API
  var copyOld = function (t) {
    var ta = document.createElement('textarea');
    ta.value = t; ta.setAttribute('readonly', ''); ta.className = 'sr-copy';
    document.body.appendChild(ta); ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
    return ok;
  };
  var copyText = function (t) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(t).catch(function () { if (!copyOld(t)) throw new Error('copy'); });
    }
    return copyOld(t) ? Promise.resolve() : Promise.reject(new Error('copy'));
  };
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-copy]');
    if (!b) return;
    var label = b.querySelector('span');
    if (!b.dataset.label) b.dataset.label = label.textContent;
    copyText(b.dataset.copy).then(function () {
      b.classList.add('done'); label.textContent = 'Đã chép';
    }, function () {
      // Không chép tự động được: bôi đen sẵn mã đơn để bấm Ctrl+C
      var code = b.closest('.o-code') && b.parentNode.querySelector('b');
      if (!code) { label.textContent = 'Chưa chép được, thử lại'; return; }
      var r = document.createRange(); r.selectNodeContents(code);
      var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
      label.textContent = 'Bấm Ctrl+C';
    });
    clearTimeout(b._t);
    b._t = setTimeout(function () { b.classList.remove('done'); label.textContent = b.dataset.label; }, 2500);
  });

  // Hỏi lại trước khi xóa
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-confirm]');
    if (b && !confirm(b.dataset.confirm)) e.preventDefault();
  });

  // Nút cần chờ lâu (kết nối Zalo Bot): đổi chữ để biết trang đang chờ
  document.addEventListener('submit', function (e) {
    var b = e.submitter;
    if (!b || !b.dataset.wait || e.defaultPrevented) return;
    setTimeout(function () { b.textContent = b.dataset.wait; b.disabled = true; }, 0);
  });

  // Ô giá: định dạng 18.000, tô màu ô đã sửa, cảnh báo chênh > 30%
  var form = document.getElementById('price-form');
  if (form) {
    var counter = form.querySelector('[data-dirty-count]');
    var dirty = false;
    var update = function () {
      var n = form.querySelectorAll('.money.changed').length;
      counter.textContent = n ? n + ' ô đã sửa, chưa lưu' : '';
      dirty = n > 0;
    };
    form.querySelectorAll('.money').forEach(function (inp) {
      inp.dataset.orig = inp.value;
      inp.addEventListener('input', function () {
        var d = digits(inp.value);
        var pos = inp.value.length - inp.selectionStart;
        inp.value = d ? Number(d).toLocaleString('vi-VN') : '';
        try { inp.setSelectionRange(inp.value.length - pos, inp.value.length - pos); } catch (e) {}
        inp.classList.toggle('changed', inp.value !== inp.dataset.orig);
        var prev = Number(inp.dataset.prev || 0);
        inp.classList.toggle('warn', !!(prev && d && Math.abs(Number(d) - prev) / prev > 0.3));
        inp.title = inp.classList.contains('warn') ? 'Chênh hơn 30% so với phiên trước, kiểm tra lại' : '';
        update();
      });
      inp.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          var all = Array.prototype.slice.call(form.querySelectorAll('input[name="' + inp.name + '"]')).filter(function (x) { return !x.closest('tr').hidden; });
          var i = all.indexOf(inp) + (e.key === 'ArrowUp' ? -1 : 1);
          if (all[i]) { e.preventDefault(); all[i].focus(); all[i].select(); }
        }
      });
    });
    form.addEventListener('submit', function () { dirty = false; });
    window.addEventListener('beforeunload', function (e) { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
  }
})();
// Xem trước ảnh trước khi lưu
(function () {
  var inp = document.querySelector('[data-photo]');
  if (!inp) return;
  inp.addEventListener('change', function () {
    var f = inp.files && inp.files[0];
    var img = document.querySelector('[data-preview]');
    var empty = document.querySelector('[data-preview-empty]');
    if (!f || !img) return;
    img.src = URL.createObjectURL(f); img.hidden = false;
    if (empty) empty.hidden = true;
  });
})();
