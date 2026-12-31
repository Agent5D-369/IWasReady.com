/* Bridging Earth & Kanaria reader.
   One engine for the preview and the complete edition. It lays the pages out for
   the screen it is on: one page on phones and upright tablets, a two-page spread
   on wide screens. Your place is stored by paragraph, so it survives rotation,
   text size changes and moving from the preview to the complete book.
   Page turning: StPageFlip 2.0.7 (MIT), js/page-flip.browser.js */
(function () {
  'use strict';
  var CFG = window.BOOK_CONFIG || {}, ITEMS = window.__BOOK_ITEMS__;
  var $ = function (id) { return document.getElementById(id); };
  var stage = $('stage'), loader = $('loader');
  var book = null, pages = [], total = 0, cur = 0, dims = null, toc = [], anchor = 0, busy = false;
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) {} }
  };
  var POS = 'bek_place', MARK = 'bek_mark', SIZE = 'bek_text';
  var STEPS = [0.85, 1, 1.15, 1.3, 1.5], step = parseInt(store.get(SIZE), 10);
  if (!(step >= 0 && step < STEPS.length)) step = 1;
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  /* ---------- layout for this screen ---------- */
  function measure() {
    var w = stage.clientWidth, h = stage.clientHeight;
    var spread = w >= 900 || (w > h && w >= 600);
    var gap = w < 600 ? 0 : 28, pw, ph;
    if (spread) {
      pw = Math.min(Math.floor((w - gap) / 2), 520);
      ph = Math.min(h - (h > 500 ? 28 : 0), Math.round(pw * 1.5));
      if (ph > 420) pw = Math.min(pw, Math.round(ph / 1.3));
    } else {
      pw = Math.min(w - gap, 640);
      ph = Math.min(h - (gap ? 28 : 0), Math.round(pw * 2.3));
      if (w >= 600) ph = Math.min(ph, Math.round(pw * 1.5));
    }
    var base = !spread && w < 600 ? 17 : h < 500 ? 16 : pw > 540 ? 18 : 16;
    var fs = Math.round(base * STEPS[step] * 10) / 10;
    var mx = Math.max(20, Math.round(pw * 0.085)), mt = ph < 420 ? 16 : 30, mb = ph < 420 ? 26 : 44;
    return { w: w, h: h, spread: spread, pw: pw, ph: ph, fs: fs, mx: mx, mt: mt, mb: mb };
  }

  /* ---------- pagination ---------- */
  function el(cls, html, item) {
    var d = document.createElement('div');
    d.className = 'page ' + (cls || ''); d.innerHTML = html || '';
    d.dataset.item = item == null ? -1 : item;
    return d;
  }
  function node(item, first) {
    if (item.type === 'h') { var h = document.createElement('h3'); h.textContent = item.text; return h; }
    var p = document.createElement('p');
    if (first && /\w/.test(item.text[0])) p.innerHTML = '<span class="drop-cap">' + esc(item.text[0]) + '</span>' + esc(item.text.slice(1));
    else p.textContent = item.text;
    return p;
  }
  function paginate() {
    var out = [], H = dims.ph - dims.mt - dims.mb;
    var probe = document.createElement('div');
    probe.className = 'page-content probe'; probe.style.cssText = 'width:' + (dims.pw - dims.mx * 2) + 'px;font-size:' + dims.fs + 'px';
    document.body.appendChild(probe);
    var firstItem = -1;
    var tall = function () { return probe.getBoundingClientRect().height > H; };
    function flush() {
      if (!probe.firstChild) return;
      var carry = null;
      if (probe.children.length > 1 && probe.lastChild.tagName === 'H3') { carry = probe.lastChild; probe.removeChild(carry); }
      var d = el('body', '<div class="page-content" style="inset:' + dims.mt + 'px ' + dims.mx + 'px ' + dims.mb + 'px">' + probe.innerHTML + '</div><div class="page-num">' + (out.length + 1) + '</div>', firstItem);
      out.push(d); probe.textContent = ''; firstItem = -1;
      if (carry) { probe.appendChild(carry); firstItem = +carry.dataset.i; }
    }
    out.push(el('cover', '<img src="assets/images/bek-cover-front.webp?v=4" alt="Bridging Earth and Kanaria, by Rick Broider">'));
    out[0].setAttribute('data-density', 'hard');
    if (dims.spread) out.push(el('endpaper'));
    out.push(el('', '<div class="plate pg-title"><b>Bridging Earth<br>&amp; Kanaria</b><i>A New Earth Field Guide to Galactic Ethics, AI, and the Architecture of Harmony</i><span>Rick Broider</span></div>'));
    out.push(el('', '<div class="plate pg-copy"><p>Copyright &copy; 2026 Rick Broider. All rights reserved.</p><p>' + (CFG.edition || '') + '</p><p>Know someone who should read this? Send them to <a href="free-book.html">iwasready.com/free-book.html</a></p></div>'));
    toc = []; var opening = false;
    ITEMS.forEach(function (it, i) {
      if (it.type === 'phase' || it.type === 'ch' || it.type === 'part') {
        flush(); var h = '';
        if (it.type === 'phase') { h = '<small>Phase</small><b>' + esc(it.roman) + '</b><hr><i>' + esc(it.word) + '</i>' + (it.sub ? '<small>' + esc(it.sub) + '</small>' : ''); toc.push({ phase: it.roman + '. ' + it.word, page: out.length }); }
        else if (it.type === 'ch') {
          var m = /Chapter\s+(\d+)/i.exec(it.label);
          h = m ? '<small>Chapter</small><b>' + m[1] + '</b>' : '<b class="named">' + esc(it.label) + '</b>';
          var next = ITEMS[i + 1], sub = it.sub || (m && next && next.type === 'h' && next.text.length < 90 ? next.text : '');
          if (it.sub) h += '<hr><i>' + esc(it.sub) + '</i>';
          toc.push({ label: it.label, sub: sub, page: out.length, item: i }); opening = true;
        } else { h = '<hr><small>Part ' + it.num + '</small><i>' + esc(it.title) + '</i><hr>'; }
        out.push(el('', '<div class="plate divider">' + h + '</div>', i));
        return;
      }
      var n = node(it, opening && it.type === 'p'); if (it.type === 'p') opening = false;
      n.dataset.i = i; probe.appendChild(n);
      if (tall()) {
        if (probe.children.length > 1) { probe.removeChild(n); flush(); probe.appendChild(n); }
        /* a paragraph taller than a whole page is split by words */
        while (tall() && it.type === 'p') {
          var words = n.textContent.split(' '), lo = 1, hi = words.length - 1;
          while (lo < hi) { var mid = (lo + hi + 1) >> 1; n.textContent = words.slice(0, mid).join(' '); if (tall()) hi = mid - 1; else lo = mid; }
          n.textContent = words.slice(0, lo).join(' ');
          if (firstItem < 0) firstItem = i;
          flush();
          n = document.createElement('p'); n.dataset.i = i; n.textContent = words.slice(lo).join(' '); probe.appendChild(n);
          if (lo >= words.length) break;
        }
      }
      if (firstItem < 0) firstItem = i;
    });
    flush(); document.body.removeChild(probe);
    if (CFG.closing) out.push(el('', '<div class="plate divider">' + CFG.closing + '</div>', ITEMS.length));
    if (dims.spread && out.length % 2 === 0) out.push(el('endpaper', '', ITEMS.length));
    var back = el('cover', '<img src="assets/images/bek-cover-back.webp?v=4" alt="Back cover. You felt it before anyone would say it. Read it as a transmission. Read it as a blueprint. It holds both.">', ITEMS.length);
    back.setAttribute('data-density', 'hard'); out.push(back);
    return out;
  }
  function pageOf(item) {
    if (item < 0) return 0;
    var at = 0;
    for (var i = 0; i < pages.length; i++) { var d = +pages[i].dataset.item; if (d >= 0 && d <= item) at = i; }
    return at;
  }

  /* ---------- build and rebuild ---------- */
  function build() {
    busy = true; dims = measure();
    if (book) { try { book.destroy(); } catch (e) {} book = null; }
    stage.textContent = '';
    var wrap = document.createElement('div'); wrap.id = 'wrap';
    var b = document.createElement('div'); b.id = 'book'; wrap.appendChild(b); stage.appendChild(wrap);
    wrap.style.width = dims.pw * (dims.spread ? 2 : 1) + 'px'; wrap.style.height = dims.ph + 'px'; b.style.fontSize = dims.fs + 'px'; /* on the book, because StPageFlip rewrites page styles */
    pages = paginate(); total = pages.length;
    pages.forEach(function (p) { b.appendChild(p); });
    book = new St.PageFlip(b, {
      width: dims.pw, height: dims.ph, size: 'fixed', showCover: true, usePortrait: !dims.spread,
      autoSize: false, flippingTime: calm ? 1 : dims.spread ? 550 : 380, maxShadowOpacity: 0.25,
      useMouseEvents: false, startPage: pageOf(anchor)
    });
    book.loadFromHTML(b.querySelectorAll('.page'));
    book.on('flip', function (e) { cur = e.data; if (!busy) remember(); paint(); });
    cur = book.getCurrentPageIndex();
    drawToc(); paint(); busy = false;
  }
  function remember() {
    var d = -1; for (var i = cur; i >= 0 && d < 0; i--) d = +pages[i].dataset.item;
    anchor = cur === 0 ? -1 : d; store.set(POS, anchor);
  }
  function section() {
    var s = cur === 0 ? 'Cover' : cur >= total - 1 ? 'Back cover' : 'Opening';
    if (cur < total - 1) toc.forEach(function (t) { if (t.label && t.page <= cur + (dims.spread ? 1 : 0)) s = t.label; });
    return s;
  }
  function paint() {
    var end = cur >= total - (dims.spread && total % 2 ? 2 : 1), pct = Math.round(cur / Math.max(1, total - 1) * 100);
    $('book').style.transform = !dims.spread ? '' : cur === 0 ? 'translateX(-25%)' : cur >= total - 1 ? 'translateX(25%)' : '';
    $('where').textContent = section(); $('page').textContent = dims.w < 600 ? pct + '%' : (cur + 1) + ' / ' + total;
    $('where-btn').setAttribute('aria-label', section() + ', page ' + (cur + 1) + ' of ' + total + '. Open contents');
    $('bar').style.width = (end ? 100 : pct) + '%';
    $('prev').disabled = cur <= 0; $('next').disabled = end;
    var name = section();
    document.querySelectorAll('#toc-list button').forEach(function (x) { x.setAttribute('aria-current', x.dataset.l === name ? 'true' : 'false'); });
    var m = store.get(MARK); $('mark').setAttribute('aria-pressed', m !== null && pageOf(+m) === cur ? 'true' : 'false');
    $('go-mark').hidden = m === null;
    $('smaller').disabled = step === 0; $('bigger').disabled = step === STEPS.length - 1;
  }
  function go(p) {
    p = Math.max(0, Math.min(total - 1, p)); book.turnToPage(p); cur = book.getCurrentPageIndex(); remember(); paint();
  }
  function next() { if (book && !$('next').disabled) book.flipNext(); hint(); }
  function prev() { if (book && !$('prev').disabled) book.flipPrev(); hint(); }

  /* ---------- contents ---------- */
  function drawToc() {
    var l = $('toc-list'); l.textContent = '';
    toc.forEach(function (t) {
      if (t.phase) { var h = document.createElement('h3'); h.textContent = t.phase; l.appendChild(h); return; }
      var x = document.createElement('button'); x.type = 'button'; x.dataset.l = t.label;
      x.innerHTML = '<span>' + esc(t.label) + '</span>' + (t.sub ? '<small>' + esc(t.sub) + '</small>' : '');
      x.onclick = function () { panel(false); go(t.page); }; l.appendChild(x);
    });
    $('jump').max = total;
  }
  function panel(on) {
    $('toc').classList.toggle('open', on); $('shade').hidden = !on; $('toc').inert = !on; $('menu').setAttribute('aria-expanded', on);
    if (on) { $('jump').value = cur + 1; $('close').focus(); var a = document.querySelector('#toc-list [aria-current=true]'); if (a) a.scrollIntoView({ block: 'center' }); } else $('menu').focus({ preventScroll: true });
  }
  var tt; function toast(s) { $('toast').textContent = s; $('toast').classList.add('show'); clearTimeout(tt); tt = setTimeout(function () { $('toast').classList.remove('show'); }, 2400); }
  function hint() { $('hint').classList.add('gone'); }
  function resizeText(d) { step = Math.max(0, Math.min(STEPS.length - 1, step + d)); store.set(SIZE, step); build(); }

  /* ---------- swipe, tap, keys ---------- */
  var t0 = null;
  stage.addEventListener('pointerdown', function (e) { t0 = t0 ? null : { x: e.clientX, y: e.clientY, id: e.pointerId, touch: e.pointerType !== 'mouse' }; });
  stage.addEventListener('pointercancel', function () { t0 = null; });
  stage.addEventListener('pointerup', function (e) {
    var s = t0; t0 = null;
    if (!s || s.id !== e.pointerId || e.target.closest('a,button')) return;
    if (window.visualViewport && visualViewport.scale > 1.05) return;
    if (String(getSelection()).length) return;
    var dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (s.touch && Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy) * 1.2) { dx < 0 ? next() : prev(); return; }
    if (Math.abs(dx) > 8 || Math.abs(dy) > 8) return;
    var r = stage.getBoundingClientRect(), f = (e.clientX - r.left) / r.width;
    if (f > 0.7 || cur === 0) next(); else if (f < 0.3) prev();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { if ($('toc').classList.contains('open')) panel(false); return; }
    if ($('toc').classList.contains('open') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') next();
    if (e.key === 'ArrowLeft' || e.key === 'PageUp') prev();
  });
  $('next').onclick = next; $('prev').onclick = prev; $('menu').onclick = $('where-btn').onclick = function () { panel(true); };
  $('close').onclick = $('shade').onclick = function () { panel(false); };
  $('smaller').onclick = function () { resizeText(-1); }; $('bigger').onclick = function () { resizeText(1); };
  $('mark').onclick = function () {
    var m = store.get(MARK);
    if (m !== null && pageOf(+m) === cur) { store.del(MARK); toast('Bookmark removed'); }
    else { remember(); store.set(MARK, anchor); toast('Page bookmarked'); }
    paint();
  };
  $('go-mark').onclick = function () { panel(false); go(pageOf(+store.get(MARK))); };
  $('jump-form').onsubmit = function (e) { e.preventDefault(); var n = parseInt($('jump').value, 10); if (n >= 1) { panel(false); go(n - 1); } };

  /* rotate or resize: lay the book out again and keep the reader's place */
  var rt; window.addEventListener('resize', function () {
    clearTimeout(rt); rt = setTimeout(function () {
      if (!dims || !stage.clientWidth) return;
      if (stage.clientWidth !== dims.w || Math.abs(stage.clientHeight - dims.h) > 90) build();
    }, 220);
  });

  var saved = parseInt(store.get(POS), 10); anchor = isNaN(saved) ? -1 : saved;
  if (anchor >= ITEMS.length) anchor = -1;
  var chapter = /^#chapter-(\d+)$/.exec(window.location.hash);
  var chapterStart = chapter ? ITEMS.findIndex(function (item) {
    return item.type === 'ch' && item.label === 'Chapter ' + chapter[1];
  }) : -1;
  if (chapterStart >= 0) anchor = chapterStart;
  var fonts = document.fonts && document.fonts.load ? Promise.all(['400 17px Lora', '600 17px Lora', 'italic 400 17px Lora'].map(function (f) { return document.fonts.load(f); })).catch(function () {}) : Promise.resolve();
  Promise.race([fonts, new Promise(function (r) { setTimeout(r, 3000); })]).then(function () {
    build(); loader.hidden = true;
    if (typeof countKanariaBookEvent === 'function') {
      var countVisibleOpen = function () {
        if (document.visibilityState !== 'visible') return;
        document.removeEventListener('visibilitychange', countVisibleOpen);
        countKanariaBookEvent('book_open');
      };
      document.addEventListener('visibilitychange', countVisibleOpen);
      countVisibleOpen();
    }
    if (cur > 0) {
      if (chapterStart < 0) toast('Picked up where you left off');
      hint();
    } else setTimeout(hint, 5000);
  });
})();
