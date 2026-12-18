/* HUNG THINH FOOD — giỏ hàng: chọn số lượng, gửi đơn, mở Zalo */
(function () {
  'use strict';
  var KEY = 'ht-cart';
  var dlg = document.getElementById('cart');
  var openBtn = document.querySelector('[data-cart-open]');
  if (!dlg || !openBtn) return;

  // biểu tượng rổ đi chợ
  var BASKET = '<svg class="ic-basket" viewBox="0 0 24 24" aria-hidden="true"><path d="M9.6 2.2a1 1 0 0 1 .3 1.4L6.8 9h10.4l-3.1-5.4a1 1 0 1 1 1.7-1L19.5 9H22a1 1 0 0 1 1 1.2l-.3 1.3a1 1 0 0 1-1 .8h-.3l-1.6 8.1A2 2 0 0 1 17.9 22H6.1a2 2 0 0 1-1.9-1.6L2.6 12.3h-.3a1 1 0 0 1-1-.8L1 10.2A1 1 0 0 1 2 9h2.5l3.7-6.5a1 1 0 0 1 1.4-.3zM8 14a1 1 0 0 0-1 1v3a1 1 0 1 0 2 0v-3a1 1 0 0 0-1-1zm4 0a1 1 0 0 0-1 1v3a1 1 0 1 0 2 0v-3a1 1 0 0 0-1-1zm4 0a1 1 0 0 0-1 1v3a1 1 0 1 0 2 0v-3a1 1 0 0 0-1-1z"/></svg>';
  var money = function (n) { return Math.round(n).toLocaleString('vi-VN') + ' đ'; };
  var qtyText = function (q) { return String(Math.round(q * 100) / 100).replace('.', ','); };
  var parseQty = function (v) {
    var n = Number(String(v || '').trim().replace(/\s/g, '').replace(',', '.'));
    return Number.isFinite(n) && n > 0 && n <= 100000 ? Math.round(n * 100) / 100 : null;
  };
  var load = function () { try { var c = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(c) ? c : []; } catch (e) { return []; } };
  var cart = load();
  var save = function () { try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch (e) { /* bỏ qua */ } render(); };

  var $ = function (s) { return dlg.querySelector(s); };
  var list = $('[data-cart-items]');
  var form = $('[data-cart-form]');
  var err = $('[data-cart-error]');
  var step = function (name) { dlg.querySelectorAll('[data-cart-step]').forEach(function (el) { el.hidden = el.dataset.cartStep !== name; }); };

  function render() {
    var count = cart.length;
    openBtn.hidden = !count && !document.querySelector('[data-add-cart]');
    openBtn.querySelector('[data-cart-count]').textContent = count;
    openBtn.querySelector('[data-cart-count]').hidden = !count;
    openBtn.setAttribute('aria-label', 'Mở giỏ hàng, ' + count + ' món');
    $('[data-cart-empty]').hidden = !!count;
    form.hidden = !count;
    $('[data-cart-total-row]').hidden = !count;
    list.innerHTML = '';
    var total = 0;
    cart.forEach(function (it, i) {
      var li = document.createElement('li');
      var line = it.price ? it.price * it.qty : 0;
      total += line;
      li.innerHTML =
        '<div class="ci-name"><b></b><small></small></div>' +
        '<label class="ci-qty"><span class="sr">Số lượng</span><input type="text" inputmode="decimal" autocomplete="off"><span class="ci-unit"></span></label>' +
        '<span class="ci-line num"></span>' +
        '<button type="button" class="ci-del" aria-label="">×</button>';
      li.querySelector('b').textContent = it.name;
      li.querySelector('small').textContent = it.price ? money(it.price) + '/' + it.unit : 'Giá liên hệ';
      var inp = li.querySelector('input');
      inp.value = qtyText(it.qty);
      li.querySelector('.ci-unit').textContent = it.unit;
      li.querySelector('.ci-line').textContent = it.price ? money(line) : '–';
      li.querySelector('.ci-del').setAttribute('aria-label', 'Bỏ ' + it.name + ' khỏi đơn');
      li.querySelector('.ci-del').addEventListener('click', function () { cart.splice(i, 1); save(); });
      inp.addEventListener('change', function () {
        var q = parseQty(inp.value);
        if (q) { it.qty = q; save(); } else { inp.value = qtyText(it.qty); }
      });
      list.appendChild(li);
    });
    $('[data-cart-total]').textContent = money(total);
    renderShip();
  }

  // Miễn phí vận chuyển khi tổng các món tính theo kg đạt mốc (mặc định 30kg)
  var FREE_KG = Number(dlg.dataset.freekg) || 30;
  function shipInfo(items) {
    var kg = 0;
    items.forEach(function (it) { if (String(it.unit).trim().toLowerCase() === 'kg') kg += Number(it.qty) || 0; });
    kg = Math.round(kg * 100) / 100;
    return { kg: kg, free: kg >= FREE_KG, need: Math.max(0, Math.round((FREE_KG - kg) * 100) / 100) };
  }
  function renderShip() {
    var box = $('[data-freeship]');
    if (!box) return;
    box.hidden = !cart.length;
    var s = shipInfo(cart);
    box.classList.toggle('ok', s.free);
    $('[data-fs-bar]').style.width = Math.min(100, s.kg / FREE_KG * 100) + '%';
    if (s.free) {
      $('[data-fs-text]').textContent = 'Đơn ' + qtyText(s.kg) + ' kg được miễn phí vận chuyển (Free Ship)';
      $('[data-fs-sub]').textContent = '';
    } else {
      $('[data-fs-text]').textContent = 'Đặt thêm ' + qtyText(s.need) + ' kg để được miễn phí vận chuyển';
      $('[data-fs-sub]').textContent = 'Đơn hiện có ' + qtyText(s.kg) + ' kg. Đơn dưới ' + qtyText(FREE_KG) + ' kg: phí vận chuyển sẽ báo khi xác nhận đơn.';
    }
  }

  function add(item) {
    var cur = cart.filter(function (x) { return x.slug === item.slug; })[0];
    if (cur) { cur.qty = Math.round((cur.qty + item.qty) * 100) / 100; cur.price = item.price; }
    else cart.push(item);
    save();
    return cur ? cur.qty : item.qty;
  }

  // Ô đặt hàng ở trang mặt hàng
  document.querySelectorAll('[data-add-cart]').forEach(function (box) {
    var inp = box.querySelector('input[name="qty"]');
    var note = box.querySelector('.order-added');
    box.querySelectorAll('[data-step]').forEach(function (b) {
      b.addEventListener('click', function () {
        var q = (parseQty(inp.value) || 0) + Number(b.dataset.step);
        inp.value = qtyText(Math.max(1, Math.round(q * 100) / 100));
      });
    });
    box.addEventListener('submit', function (e) {
      e.preventDefault();
      var q = parseQty(inp.value);
      if (!q) {
        note.hidden = false; note.className = 'order-added bad';
        note.textContent = 'Hãy nhập số lượng lớn hơn 0, ví dụ 2 hoặc 2,5.';
        inp.focus();
        return;
      }
      var d = box.dataset;
      var total = add({ slug: d.slug, name: d.name, unit: d.unit, price: Number(d.price) || 0, qty: q });
      note.hidden = false; note.className = 'order-added';
      note.innerHTML = '';
      note.appendChild(document.createTextNode('Đã thêm ' + qtyText(q) + ' ' + d.unit + ' ' + d.name.toLowerCase() + ' (trong đơn: ' + qtyText(total) + ' ' + d.unit + '). '));
      var link = document.createElement('button');
      link.type = 'button'; link.className = 'linkish cart-link';
      link.innerHTML = BASKET + '<span>Xem giỏ hàng và đặt hàng</span>';
      link.addEventListener('click', openCart);
      note.appendChild(link);
    });
  });

  function openCart() {
    step('list'); err.hidden = true; render();
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  }
  openBtn.addEventListener('click', openCart);
  dlg.addEventListener('click', function (e) {
    if (e.target === dlg || e.target.closest('[data-cart-close]')) dlg.close ? dlg.close() : dlg.removeAttribute('open');
  });

  // Ghi nhớ tên, số điện thoại, địa chỉ cho lần đặt sau
  var INFO = 'ht-khach';
  try {
    var saved = JSON.parse(localStorage.getItem(INFO)) || {};
    ['name', 'phone', 'address'].forEach(function (k) { if (saved[k]) form.elements[k].value = saved[k]; });
  } catch (e) { /* bỏ qua */ }

  function orderText(code, items, total, f) {
    var lines = ['ĐƠN HÀNG ' + code + ' - HUNG THINH FOOD', 'Khách: ' + f.name + ' - ' + f.phone];
    if (f.address) lines.push('Giao đến: ' + f.address);
    lines.push('');
    items.forEach(function (it, i) {
      lines.push((i + 1) + '. ' + it.name + ': ' + qtyText(it.qty) + ' ' + it.unit + (it.price ? ' x ' + money(it.price) + ' = ' + money(it.price * it.qty) : ' (giá liên hệ)'));
    });
    lines.push('', 'Tạm tính: ' + money(total));
    var s = shipInfo(items);
    if (s.kg) lines.push('Tổng khối lượng: ' + qtyText(s.kg) + ' kg');
    lines.push(s.free ? 'Vận chuyển: Miễn phí (đơn từ ' + qtyText(FREE_KG) + ' kg)' : 'Vận chuyển: báo phí khi xác nhận (đơn dưới ' + qtyText(FREE_KG) + ' kg)');
    if (f.note) lines.push('Ghi chú: ' + f.note);
    return lines.join('\n');
  }

  var copy = function (text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return false; });
    return Promise.resolve(false);
  };

  var sending = false;
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (sending) return;
    var f = {};
    ['name', 'phone', 'address', 'note', 'website'].forEach(function (k) { f[k] = form.elements[k].value.trim(); });
    var digits = f.phone.replace(/\D/g, '');
    if (!f.name || digits.length < 9 || digits.length > 12) {
      err.hidden = false; err.textContent = 'Hãy nhập họ tên và số điện thoại (9–12 chữ số) để cửa hàng xác nhận đơn.';
      (f.name ? form.elements.phone : form.elements.name).focus();
      return;
    }
    err.hidden = true; sending = true;
    // Mở sẵn tab cho Zalo ngay lúc khách bấm (trình duyệt chặn mở tab sau khi chờ máy chủ trả lời)
    var zalo = 'https://zalo.me/' + dlg.dataset.zalo;
    var win = null;
    // chỉ mở Zalo tự động khi đơn được gửi thẳng tới Zalo cửa hàng (đã kết nối Zalo Bot)
    if (dlg.dataset.zbot === '1') try { win = window.open('', '_blank'); if (win) { win.opener = null; win.document.title = 'Đang mở Zalo...'; } } catch (x) { win = null; }
    var btn = form.querySelector('button[type="submit"]');
    btn.disabled = true; btn.textContent = 'Đang gửi đơn...';
    try { localStorage.setItem(INFO, JSON.stringify({ name: f.name, phone: f.phone, address: f.address })); } catch (x) { /* bỏ qua */ }
    fetch('/api/don-hang', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: f.name, phone: f.phone, address: f.address, note: f.note, website: f.website, items: cart.map(function (it) { return { slug: it.slug, qty: it.qty }; }) }),
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || !j.ok) throw new Error(j.error || 'Chưa gửi được đơn. Hãy thử lại hoặc nhắn Zalo trực tiếp.'); return j; });
    }).then(function (j) {
      var text = orderText(j.code, j.items || cart, j.total || 0, f);
      dlg.querySelectorAll('[data-done-code]').forEach(function (el) { el.textContent = j.code; });
      $('[data-done-text]').value = text;
      $('[data-done-sent]').hidden = !j.sentToZalo;
      $('[data-done-manual]').hidden = !!j.sentToZalo;
      $('[data-copy-note]').hidden = !!j.sentToZalo;
      if (win && !win.closed) { try { win.location.href = zalo; } catch (x) { /* bỏ qua */ } }
      step('done');
      cart = []; save();
      form.elements.note.value = '';
      // chép sẵn nếu trình duyệt cho phép; khách vẫn bấm "Sao Chép Nội Dung Đơn" cho chắc
      return copy(text).then(function () { var b = $('[data-copy]'); if (b && !j.sentToZalo) b.focus(); });
    }).catch(function (x) {
      if (win && !win.closed) win.close();
      err.hidden = false; err.textContent = x.message;
    }).then(function () {
      sending = false; btn.disabled = false; btn.textContent = 'Đặt hàng qua Zalo';
    });
  });

  $('[data-copy]').addEventListener('click', function () {
    var ta = $('[data-done-text]');
    var b = this;
    copy(ta.value).then(function (ok) {
      if (!ok) { ta.focus(); ta.select(); try { ok = document.execCommand('copy'); } catch (x) { ok = false; } }
      b.textContent = ok ? 'Đã sao chép ✓' : 'Hãy chọn và chép nội dung';
      setTimeout(function () { b.textContent = 'Sao Chép Nội Dung Đơn'; }, 2500);
    });
  });

  window.addEventListener('storage', function (e) { if (e.key === KEY) { cart = load(); render(); } });
  render();
})();
