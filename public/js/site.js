/* HUNG THINH FOOD — lọc bảng giá và biểu đồ lịch sử giá */
(function () {
  'use strict';
  var fold = function (s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase();
  };
  var fmt = function (n) { return Math.round(n).toLocaleString('vi-VN'); };

  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-print]')) window.print();
  });

  // ---------- Bảng giá ----------
  var table = document.getElementById('price-table');
  if (table) {
    var q = document.getElementById('q');
    var sort = document.getElementById('sort');
    var chips = Array.prototype.slice.call(document.querySelectorAll('.chip'));
    var empty = document.getElementById('empty');
    var groups = Array.prototype.slice.call(table.tBodies);
    var items = Array.prototype.slice.call(table.querySelectorAll('tr.item'));
    var flatBody = document.createElement('tbody');
    var cat = (chips.filter(function (c) { return c.getAttribute('aria-pressed') === 'true'; })[0] || {}).dataset;
    cat = cat ? cat.cat || '' : '';

    var apply = function () {
      var term = fold(q.value.trim());
      var mode = sort.value;
      var shown = 0;
      items.forEach(function (tr) {
        var ok = (!cat || tr.dataset.cat === cat) && (!term || fold(tr.dataset.name).indexOf(term) !== -1);
        tr.hidden = !ok;
        if (ok) shown++;
      });
      if (mode === 'cat') {
        // trả các dòng về nhóm danh mục ban đầu
        items.forEach(function (tr) {
          var g = groups.filter(function (b) { return b.dataset.group === tr.dataset.cat; })[0];
          if (g && tr.parentNode !== g) g.appendChild(tr);
        });
        groups.forEach(function (g) {
          var rows = Array.prototype.slice.call(g.querySelectorAll('tr.item'));
          rows.sort(function (a, b) { return a.dataset.sort - b.dataset.sort; }).forEach(function (r) { g.appendChild(r); });
          g.hidden = !rows.some(function (r) { return !r.hidden; });
        });
        if (flatBody.parentNode) flatBody.remove();
        table.classList.remove('flat');
      } else {
        var cmp = {
          name: function (a, b) { return a.dataset.name.localeCompare(b.dataset.name, 'vi'); },
          up: function (a, b) { return b.dataset.pct - a.dataset.pct; },
          down: function (a, b) { return a.dataset.pct - b.dataset.pct; },
          price: function (a, b) { return a.dataset.price - b.dataset.price; },
        }[mode];
        items.slice().sort(cmp).forEach(function (tr) { flatBody.appendChild(tr); });
        groups.forEach(function (g) { g.hidden = true; });
        table.appendChild(flatBody);
        table.classList.add('flat');
      }
      empty.hidden = shown > 0;
      var url = new URL(location.href);
      if (cat) url.searchParams.set('danh-muc', cat); else url.searchParams.delete('danh-muc');
      if (q.value.trim()) url.searchParams.set('q', q.value.trim()); else url.searchParams.delete('q');
      history.replaceState(null, '', url);
    };
    chips.forEach(function (c) {
      c.addEventListener('click', function () {
        cat = c.dataset.cat;
        chips.forEach(function (x) { x.setAttribute('aria-pressed', String(x === c)); });
        apply();
      });
    });
    // Dạng bảng / dạng ảnh (ghi nhớ lựa chọn)
    var views = Array.prototype.slice.call(document.querySelectorAll('[data-view]'));
    var setView = function (v) {
      table.classList.toggle('as-grid', v === 'grid');
      // dạng ảnh lớn thì cho trình duyệt lấy bản ảnh 720px
      table.querySelectorAll('img[srcset]').forEach(function (im) { im.sizes = v === 'grid' ? '(max-width: 720px) 50vw, 300px' : '60px'; });
      views.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.view === v)); });
      try { localStorage.setItem('ht-view', v); } catch (e) {}
    };
    views.forEach(function (b) { b.addEventListener('click', function () { setView(b.dataset.view); }); });
    try { if (localStorage.getItem('ht-view') === 'grid') setView('grid'); } catch (e) {}
    q.addEventListener('input', apply);
    sort.addEventListener('change', apply);
    apply();
  }

  // ---------- Biểu đồ giá ----------
  var chartEl = document.getElementById('chart');
  var dataEl = document.getElementById('hist-data');
  if (chartEl && dataEl) {
    var data = JSON.parse(dataEl.textContent);
    var all = data.history;
    var range = 30;
    var NS = 'http://www.w3.org/2000/svg';
    var el = function (name, attrs, parent) {
      var n = document.createElementNS(NS, name);
      for (var k in attrs) n.setAttribute(k, attrs[k]);
      if (parent) parent.appendChild(n);
      return n;
    };
    var dmy = function (iso) { var p = iso.split('-'); return p[2] + '/' + p[1]; };

    var draw = function () {
      chartEl.innerHTML = '';
      var pts = all.slice(-range);
      if (pts.length < 2) { chartEl.innerHTML = '<p class="chart-empty">Biểu đồ sẽ hiện khi có giá từ hai ngày trở lên. Giá được cập nhật hằng ngày.</p>'; return; }
      var W = chartEl.clientWidth, H = chartEl.clientHeight;
      var m = { t: 12, r: 12, b: 26, l: 56 };
      var vals = pts.map(function (p) { return p[1]; });
      var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
      // trục giá tròn số (500, 1.000, 2.000, 5.000...)
      var raw = Math.max((hi - lo) / 4, hi * 0.01, 1);
      var mag = Math.pow(10, Math.floor(Math.log10(raw)));
      var step = [1, 2, 2.5, 5, 10].map(function (k) { return k * mag; }).filter(function (v) { return v >= raw; })[0];
      lo = Math.max(0, Math.floor(lo / step) * step); hi = Math.ceil(hi / step) * step;
      if (hi === lo) hi = lo + step;
      var nTicks = Math.round((hi - lo) / step);
      var x = function (i) { return m.l + (i / (pts.length - 1)) * (W - m.l - m.r); };
      var y = function (v) { return m.t + (1 - (v - lo) / (hi - lo)) * (H - m.t - m.b); };
      var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, 'aria-hidden': 'true' }, chartEl);
      var grid = el('g', { class: 'grid' }, svg);
      var axis = el('g', { class: 'axis' }, svg);
      for (var i = 0; i <= nTicks; i++) {
        var v = lo + step * i;
        el('line', { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v) }, grid);
        el('text', { x: m.l - 8, y: y(v) + 4, 'text-anchor': 'end' }, axis).textContent = fmt(v);
      }
      var ticks = range > 40 ? 6 : 5;
      for (var t = 0; t < ticks; t++) {
        var idx = Math.round(t * (pts.length - 1) / (ticks - 1));
        el('text', { x: x(idx), y: H - 6, 'text-anchor': t === 0 ? 'start' : t === ticks - 1 ? 'end' : 'middle' }, axis).textContent = dmy(pts[idx][0]);
      }
      var d = pts.map(function (p, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p[1]).toFixed(1); }).join(' ');
      el('path', { class: 'area', d: d + ' L' + x(pts.length - 1) + ' ' + (H - m.b) + ' L' + m.l + ' ' + (H - m.b) + ' Z' }, svg);
      el('path', { class: 'line', d: d }, svg);
      var last = pts.length - 1;
      el('circle', { class: 'dot', cx: x(last), cy: y(pts[last][1]), r: 4 }, svg);
      var cursor = el('line', { class: 'cursor', y1: m.t, y2: H - m.b, visibility: 'hidden' }, svg);
      var hot = el('circle', { class: 'dot', r: 5, visibility: 'hidden' }, svg);
      var tip = document.createElement('div');
      tip.className = 'chart-tip'; tip.hidden = true; chartEl.appendChild(tip);
      var show = function (clientX) {
        var rect = chartEl.getBoundingClientRect();
        var px = clientX - rect.left;
        var i = Math.round(((px - m.l) / (W - m.l - m.r)) * (pts.length - 1));
        i = Math.max(0, Math.min(pts.length - 1, i));
        var cx = x(i), cy = y(pts[i][1]);
        cursor.setAttribute('x1', cx); cursor.setAttribute('x2', cx); cursor.setAttribute('visibility', 'visible');
        hot.setAttribute('cx', cx); hot.setAttribute('cy', cy); hot.setAttribute('visibility', 'visible');
        tip.hidden = false;
        tip.innerHTML = '<b>' + fmt(pts[i][1]) + ' đ</b>/' + data.unit + '<br>' + dmy(pts[i][0]);
        tip.style.left = Math.max(50, Math.min(W - 50, cx)) + 'px';
        tip.style.top = cy + 'px';
      };
      var hide = function () { cursor.setAttribute('visibility', 'hidden'); hot.setAttribute('visibility', 'hidden'); tip.hidden = true; };
      chartEl.onpointermove = function (e) { show(e.clientX); };
      chartEl.onpointerdown = function (e) { show(e.clientX); };
      chartEl.onpointerleave = hide;
    };
    document.querySelectorAll('.seg button').forEach(function (b) {
      b.addEventListener('click', function () {
        range = Number(b.dataset.range);
        document.querySelectorAll('.seg button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        draw();
      });
    });
    var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(draw, 120); });
    draw();
  }
})();

// Menu điện thoại, nút lên đầu trang, slider đầu trang
(function () {
  var btn = document.querySelector('[data-menu]');
  var nav = document.getElementById('site-nav');
  if (btn && nav) btn.addEventListener('click', function () {
    var open = btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', String(open));
    nav.hidden = !open;
  });

  var top = document.querySelector('[data-top]');
  if (top) {
    var onScroll = function () { top.hidden = window.scrollY < 600; };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    top.addEventListener('click', function () { window.scrollTo({ top: 0 }); });
  }

  var slider = document.querySelector('[data-slider]');
  if (!slider) return;
  var slides = Array.prototype.slice.call(slider.querySelectorAll('.slide'));
  var dots = Array.prototype.slice.call(slider.querySelectorAll('[data-dot]'));
  if (slides.length < 2) return;
  var cur = 0, timer = null;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var go = function (n) {
    cur = (n + slides.length) % slides.length;
    slides.forEach(function (s, i) {
      s.classList.toggle('is-active', i === cur);
      if (i === cur) s.removeAttribute('aria-hidden'); else s.setAttribute('aria-hidden', 'true');
    });
    dots.forEach(function (d, i) { d.setAttribute('aria-current', String(i === cur)); });
  };
  var play = function () { if (!reduce) { clearInterval(timer); timer = setInterval(function () { go(cur + 1); }, 6000); } };
  slider.querySelector('[data-prev]').addEventListener('click', function () { go(cur - 1); play(); });
  slider.querySelector('[data-next]').addEventListener('click', function () { go(cur + 1); play(); });
  dots.forEach(function (d) { d.addEventListener('click', function () { go(+d.dataset.dot); play(); }); });
  slider.addEventListener('mouseenter', function () { clearInterval(timer); });
  slider.addEventListener('mouseleave', play);
  slider.addEventListener('focusin', function () { clearInterval(timer); });
  var x0 = null;
  slider.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
  slider.addEventListener('touchend', function (e) {
    if (x0 === null) return;
    var dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 40) { go(cur + (dx < 0 ? 1 : -1)); play(); }
  });
  play();
})();

/* Trang mặt hàng: phím ← → và vuốt trên ảnh để qua mặt hàng trước / sau */
(function () {
  var prev = document.querySelector('[data-nav-prev]');
  var next = document.querySelector('[data-nav-next]');
  if (!prev || !next) return;
  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    var t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (document.querySelector('dialog[open]')) return;
    if (e.key === 'ArrowLeft') location.href = prev.href;
    if (e.key === 'ArrowRight') location.href = next.href;
  });
  var wrap = prev.closest('.photo-wrap');
  var x0 = null, y0 = null;
  wrap.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  wrap.addEventListener('touchend', function (e) {
    if (x0 === null) return;
    var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) location.href = (dx < 0 ? next : prev).href;
  });
})();

/* Trang Sản phẩm: lọc ngay khi gõ, có dấu hay không dấu đều tìm được */
(function () {
  var form = document.querySelector('[data-product-search]');
  var box = document.getElementById('ket-qua');
  if (!form || !box) return;
  var input = form.querySelector('input');
  var status = box.querySelector('[data-search-status]');
  var empty = box.querySelector('[data-search-empty]');
  var clean = function (s) { return ' ' + String(s || '').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); };
  var fold = function (s) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd'); };
  var items = Array.prototype.map.call(box.querySelectorAll('li[data-name]'), function (li) {
    var n = clean(li.dataset.name);
    return { li: li, name: n, plain: fold(n) };
  });
  var blocks = Array.prototype.map.call(box.querySelectorAll('.cat-block'), function (b) {
    var link = document.querySelector('.cat-jump a[href="#' + b.id + '"]');
    var count = link && link.querySelector('small');
    return { el: b, link: link, count: count, total: count ? count.textContent : '' };
  });
  // mỗi từ khách gõ phải khớp đầu một từ trong tên
  var match = function (key, text) {
    var words = text.trim().split(' ');
    return items.filter(function (it) { return words.every(function (w) { return it[key].indexOf(' ' + w) !== -1; }); });
  };

  function apply() {
    var term = clean(input.value);
    var on = !!term.trim();
    var hits = items;
    if (on) {
      // gõ có dấu: ưu tiên đúng dấu ("cà" không ra "cải"); không có thì tìm không dấu
      hits = term !== fold(term) ? match('name', term) : [];
      if (!hits.length) hits = match('plain', fold(term));
    }
    items.forEach(function (it) { it.li.hidden = hits.indexOf(it) === -1; });
    blocks.forEach(function (b) {
      var found = b.el.querySelectorAll('li[data-name]:not([hidden])').length;
      var hide = on && !found;
      if (b.count) b.count.textContent = on ? found : b.total;
      b.el.hidden = hide;
      if (b.link) b.link.hidden = hide;
    });
    box.classList.toggle('searching', on);
    status.hidden = !on || !hits.length;
    status.textContent = on ? 'Tìm thấy ' + hits.length + ' mặt hàng cho "' + input.value.trim() + '"' : '';
    empty.hidden = !on || hits.length > 0;
    var url = new URL(location.href);
    if (on) { url.searchParams.set('q', input.value.trim()); url.hash = ''; } else url.searchParams.delete('q');
    if (url.href !== location.href) history.replaceState(null, '', url);
  }
  input.addEventListener('input', apply);
  form.addEventListener('submit', function (e) { e.preventDefault(); apply(); input.blur(); });
  var q = new URLSearchParams(location.search).get('q');
  if (q) input.value = q;
  if (input.value) apply();
})();
