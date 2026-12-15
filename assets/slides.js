/* Deck engine: turns a chapter page into 16:9 slides, or shows it as one page (?view=page). */
(function () {
  'use strict';
  var P = new URLSearchParams(location.search);
  var PAGE = P.get('view') === 'page';
  var B = document.body, H = document.documentElement;
  var D = B.dataset;
  var CHS = []; try { CHS = JSON.parse(D.chs || '[]'); } catch (e) {}
  var BIG = 'figure, .panel, .tw, details.ex, .quiz, .paper, .m3d, .refs, .big';
  var MINZ = 0.5, MAXZ = 1.45;
  var slides = [], cur = 0, sections = [];
  var Deck = window.Deck = { slides: slides };

  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function fire(name, detail) { document.dispatchEvent(new CustomEvent(name, { detail: detail || {} })); }
  function math(root) { if (window.mathify) window.mathify(root); }

  /* ---------- shared: simulators, models, quizzes ---------- */
  function renderPanels(root) {
    (root || document).querySelectorAll('.panel[data-sim]').forEach(function (p) {
      if (p.dataset.done) return;
      var f = window.SIMS && window.SIMS[p.dataset.sim];
      if (!f) return;
      p.dataset.done = '1';
      p.classList.add('sim');
      try { f(p); } catch (e) { console.error('sim ' + p.dataset.sim, e); }
      math(p);
    });
  }
  function mountModels(root) {
    if (!window.Models3D) return;
    (root || document).querySelectorAll('.m3d[data-model]').forEach(function (m) { window.Models3D.mount(m); });
  }
  function bindQuiz(root) {
    root.querySelectorAll('.quiz .q').forEach(function (q) {
      if (q.dataset.bound) return; q.dataset.bound = '1';
      var a = +q.dataset.a;
      q.querySelectorAll('ol.opts li').forEach(function (li, i) {
        li.addEventListener('click', function () {
          q.querySelectorAll('ol.opts li').forEach(function (x, j) { x.classList.remove('right', 'wrong'); if (j === a) x.classList.add('right'); });
          if (i !== a) li.classList.add('wrong');
          q.classList.add('done');
          math(q);
          if (!PAGE) setTimeout(function () { fit(slides[cur]); }, 30);
        });
      });
    });
  }
  function markAnswers(on) {
    document.querySelectorAll('.quiz .q').forEach(function (q) {
      var a = +q.dataset.a;
      q.querySelectorAll('ol.opts li').forEach(function (li, j) { li.classList.toggle('pr-right', on && j === a); });
    });
  }
  function selLabels(on) {
    document.querySelectorAll('.selpr').forEach(function (x) { x.remove(); });
    if (!on) return;
    document.querySelectorAll('.sim select').forEach(function (x) {
      var o = x.options[x.selectedIndex], sp = document.createElement('span');
      sp.className = 'selpr'; sp.textContent = o ? o.text : ''; x.parentNode.insertBefore(sp, x.nextSibling);
    });
  }
  var opened = [];
  function openSolutions() {
    document.querySelectorAll('details.ex').forEach(function (d) { if (!d.open) { d.open = true; opened.push(d); } });
  }
  function closeSolutions() { opened.forEach(function (d) { d.open = false; }); opened = []; }

  /* touch detection */
  var lastTouch = 0;
  function setTouch() { H.classList.add('touch'); }
  if (window.matchMedia && matchMedia('(pointer: coarse)').matches) setTouch();
  window.addEventListener('touchstart', function () { lastTouch = Date.now(); setTouch(); }, { passive: true, capture: true });

  /* ================= PAGE VIEW ================= */
  if (PAGE) {
    B.classList.add('pageview');
    var bar = el('div', 'sitebar');
    var here = location.pathname.split('/').pop();
    bar.innerHTML = '<a href="' + (D.home || '../index.html') + '">Home</a>' +
      (D.prev ? '<a href="' + D.prev + '?view=page">Previous: ' + D.prevt + '</a>' : '') +
      '<span class="sp"></span>' +
      (D.next ? '<a href="' + D.next + '?view=page">Next: ' + D.nextt + '</a>' : '') +
      '<a href="' + here + '">Slides</a><a href="#" class="prn">Print</a>';
    B.insertBefore(bar, B.firstChild);
    bar.querySelector('.prn').onclick = function (e) { e.preventDefault(); window.print(); };
    var main = document.querySelector('main');
    var nav = el('div', 'pnav');
    if (D.prev) nav.appendChild(el('a', '', 'Previous: ' + D.prevt)).href = D.prev + '?view=page';
    nav.appendChild(el('a', '', 'Course home')).href = D.home || '../index.html';
    if (D.next) nav.appendChild(el('a', '', 'Next: ' + D.nextt)).href = D.next + '?view=page';
    main.appendChild(nav);
    document.querySelectorAll('details.ex>summary').forEach(function (s) { if (!s.querySelector('.sol')) { var g = s.querySelector('.given'); s.insertBefore(el('span', 'sol', 'Show the solution'), g); } });
    bindQuiz(document);
    renderPanels(document);
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { mountModels(e.target.parentNode); io.unobserve(e.target); } }); }, { rootMargin: '300px' });
      document.querySelectorAll('.m3d[data-model]').forEach(function (m) { io.observe(m); });
    } else mountModels(document);
    math(document.body);
    window.addEventListener('beforeprint', function () {
      H.classList.add('pageprint'); openSolutions(); markAnswers(true); renderPanels(document);
      fire('deck:print'); selLabels(true); fire('slidefit');
    });
    window.addEventListener('afterprint', function () { H.classList.remove('pageprint'); closeSolutions(); markAnswers(false); selLabels(false); });
    Deck.preparePrint = function () {
      H.classList.add('pageprint'); openSolutions(); markAnswers(true); renderPanels(document); fire('deck:print'); selLabels(true);
      return (window.Models3D ? window.Models3D.prepareAll() : Promise.resolve()).then(function () { fire('slidefit'); });
    };
    return;
  }

  /* ================= DECK ================= */
  B.classList.add('deckmode');
  var main = document.querySelector('main');
  var header = main.querySelector('header.chap');
  var chapTitle = header.querySelector('h1').textContent;
  var chapNo = D.chap || '';
  var stage = el('div', 'stage'), deck = el('div', 'deck');
  stage.appendChild(deck); B.appendChild(stage);

  function newSlide(kick, title, cls) {
    var s = el('div', 'slide' + (cls ? ' ' + cls : ''));
    var hd = el('div', 'shead');
    if (kick) hd.appendChild(el('div', 'kick', kick));
    if (title) hd.appendChild(el('h2', '', title));
    var body = el('div', 'sbody'), f = el('div', 'sfit');
    body.appendChild(f);
    s.appendChild(hd); s.appendChild(body);
    s.appendChild(el('div', 'sfoot', '<span>' + (D.code || '') + '  ' + chapTitle + '</span><span class="pg"></span>'));
    deck.appendChild(s); slides.push(s);
    s._f = f; s._kick = kick; s._title = title;
    return s;
  }

  /* title slide */
  var t = newSlide('', '', 'title nofit');
  t.querySelector('.shead').remove();
  var tb = t._f;
  tb.appendChild(el('div', 'meta', (D.course || '') + (chapNo ? '  |  Sub-module ' + chapNo : '')));
  tb.appendChild(el('h1', '', header.querySelector('h1').innerHTML));
  var sub = header.querySelector('.sub'); if (sub) tb.appendChild(el('div', 'sub', sub.innerHTML));
  var toc = el('ol', 'toc'); tb.appendChild(toc);
  var tn = el('div', 'tnavl');
  tn.innerHTML = (D.prev ? '<a href="' + D.prev + '">Previous: ' + D.prevt + '</a>' : '<span></span>') + (D.next ? '<a href="' + D.next + '">Next: ' + D.nextt + '</a>' : '<span></span>');
  t.appendChild(tn);

  /* introduction slide */
  var purpose = header.querySelector('.purpose');
  if (purpose) {
    var it = newSlide(chapTitle, 'About this sub-module', 'intro nofit');
    it._f.appendChild(purpose);
  }

  /* content slides */
  main.querySelectorAll(':scope > section').forEach(function (sec) {
    var h2 = sec.querySelector(':scope > h2');
    var secTitle = h2 ? h2.innerHTML : '';
    var secPlain = h2 ? h2.textContent : '';
    var kick = chapTitle, title = secTitle;
    var s = newSlide(kick, title);
    sections.push({ t: secPlain, i: slides.length - 1 });
    var li = el('li', '', '<a href="#">' + secPlain.replace(/^\s*[\d.]+\s*/, '') + '</a>');
    (function (idx) { li.querySelector('a').onclick = function (e) { e.preventDefault(); go(idx); }; })(slides.length - 1);
    toc.appendChild(li);
    var bigDone = false;
    Array.prototype.slice.call(sec.children).forEach(function (c) {
      if (c === h2) { c.remove(); return; }
      if (c.tagName === 'H3') {
        kick = secPlain; title = c.innerHTML;
        if (!s._f.children.length) {
          var hk = s.querySelector('.shead .kick'), hh = s.querySelector('.shead h2');
          if (hk) hk.innerHTML = kick; if (hh) hh.innerHTML = title; s._kick = kick; s._title = title;
        } else s = newSlide(kick, title);
        bigDone = false; c.remove(); return;
      }
      if (c.classList.contains('brk')) { s = newSlide(kick, title); bigDone = false; c.remove(); return; }
      var f = s._f, kids = f.children;
      if (c.matches(BIG)) {
        if (c.classList.contains('paper')) {
          var np = f.querySelectorAll('.paper').length;
          var other = Array.prototype.some.call(kids, function (k) { return k.matches(BIG) && !k.classList.contains('paper'); });
          var text = Array.prototype.some.call(kids, function (k) { return !k.classList.contains('paper'); });
          if (other || np >= 2 || (np === 1 && text)) { s = newSlide(kick, title); }
          s._f.appendChild(c); bigDone = false; return;
        }
        if (c.classList.contains('quiz')) {
          var qs = c.querySelectorAll('.q'), first = true;
          qs.forEach(function (q) {
            var w = el('div', 'quiz'); w.appendChild(q);
            var onlyLead = s._f.children.length === 0 || (s._f.children.length === 1 && s._f.children[0].classList.contains('lead'));
            if (!(first && onlyLead)) s = newSlide(kick, title);
            s._f.appendChild(w); first = false;
          });
          c.remove(); bigDone = true; return;
        }
        var lead = kids.length && kids[kids.length - 1].classList.contains('lead') ? kids[kids.length - 1] : null;
        var onlyLead = kids.length === 0 || (kids.length === 1 && lead);
        if (!onlyLead) { s = newSlide(kick, title); if (lead) s._f.appendChild(lead); }
        s._f.appendChild(c);
        if (c.classList.contains('m3d')) s.classList.add('nofit', 'm3dslide');
        bigDone = true; return;
      }
      if (bigDone) { s = newSlide(kick, title); bigDone = false; }
      s._f.appendChild(c);
    });
  });

  /* end slide */
  var end = newSlide('', 'What next', 'endslide nofit');
  if (D.next) {
    end._f.innerHTML = '<a class="nx" href="' + D.next + '">Next sub-module: ' + D.nextt + '</a>' +
      (D.prev ? '<a href="' + D.prev + '">Previous: ' + D.prevt + '</a>' : '') +
      '<a href="' + (D.home || '../index.html') + '">Course home</a>';
  } else {
    end._f.innerHTML = '<p>This is the last sub-module of the module.</p>' +
      (D.prev ? '<a href="' + D.prev + '">Previous: ' + D.prevt + '</a>' : '') +
      '<a class="nx" href="' + (D.home || '../index.html') + '">Course home</a>';
  }
  main.remove();

  document.querySelectorAll('details.ex>summary').forEach(function (s) { if (!s.querySelector('.sol')) { var g = s.querySelector('.given'); s.insertBefore(el('span', 'sol', 'Show the solution'), g); } });
  slides.forEach(function (s, i) { var pg = s.querySelector('.sfoot .pg'); if (pg) pg.textContent = (i + 1) + ' / ' + (slides.length - 1); });
  bindQuiz(deck);

  /* ---------- fit ---------- */
  function overWide(f) {
    var w = f.querySelectorAll('.eq, .tw, .katex-display, .sim .work, .sim .sg');
    for (var i = 0; i < w.length; i++) {
      var d = w[i].closest('details');
      if (d && !d.open && !w[i].closest('summary')) continue;
      if (w[i].scrollWidth > w[i].clientWidth + 1) return true;
    }
    return false;
  }
  function fits(s, z) {
    var f = s._f, b = f.parentNode;
    f.style.zoom = z;
    var fr = f.getBoundingClientRect(), br = b.getBoundingClientRect();
    if (fr.bottom > br.bottom + 0.5) return false;
    if (f.scrollWidth > f.clientWidth + 1) return false;
    return !overWide(f);
  }
  function fit(s) {
    if (!s || s.classList.contains('nofit')) { if (s) s._zoom = 1; return; }
    if (!s.offsetParent && !H.classList.contains('printing')) return;
    var lo = MINZ, hi = MAXZ;
    if (fits(s, hi)) { s._zoom = hi; return; }
    if (!fits(s, lo)) { s._zoom = lo; s._f.style.zoom = lo; return; }
    for (var k = 0; k < 9; k++) { var m = (lo + hi) / 2; if (fits(s, m)) lo = m; else hi = m; }
    s._f.style.zoom = lo; s._zoom = lo;
  }
  Deck.fit = fit;

  /* ---------- scale stage ---------- */
  var SCALE = 1;
  function layout() {
    if (H.classList.contains('printing')) return;
    var W = stage.clientWidth, Hh = stage.clientHeight;
    SCALE = Math.min(W / 1280, Hh / 720);
    window.DECK_SCALE = SCALE;
    deck.style.transform = 'translate(' + ((W - 1280 * SCALE) / 2) + 'px,' + ((Hh - 720 * SCALE) / 2) + 'px) scale(' + SCALE + ')';
  }
  window.addEventListener('resize', function () { layout(); fire('slidefit'); });

  /* ---------- bar ---------- */
  var bar = el('div', 'deckbar');
  var chsel = '';
  if (CHS.length) {
    chsel = '<select class="chsel" title="Go to sub-module">' + CHS.map(function (c) {
      return '<option value="' + c.href + '"' + (c.cur ? ' selected' : '') + '>' + c.t + '</option>';
    }).join('') + '</select>';
  }
  bar.innerHTML = '<div class="prog"></div><a href="' + (D.home || '../index.html') + '">Home</a>' + chsel +
    '<span class="ttl"></span><select class="jump" title="Jump to section"></select>' +
    '<button class="pv" title="Previous (left arrow)">Previous</button><span class="cnt"></span><button class="nx" title="Next (space or right arrow)">Next</button>' +
    '<a class="opt" href="?view=page">Page view</a><button class="opt fs">Full screen</button><button class="opt pdf">PDF</button>';
  B.appendChild(bar);
  var jump = bar.querySelector('.jump');
  jump.innerHTML = '<option value="0">Title</option>' + sections.map(function (x) { return '<option value="' + x.i + '">' + x.t + '</option>'; }).join('');
  jump.onchange = function () { go(+jump.value); };
  var cs = bar.querySelector('.chsel'); if (cs) cs.onchange = function () { location.href = cs.value; };
  bar.querySelector('.pv').onclick = function () { go(cur - 1); };
  bar.querySelector('.nx').onclick = next;
  bar.querySelector('.fs').onclick = toggleFs;
  bar.querySelector('.pdf').onclick = function () { Deck.printPdf(); };
  var tl = el('div', 'tnav l', '&lsaquo;'), tr = el('div', 'tnav r', '&rsaquo;');
  tl.onclick = function () { go(cur - 1); }; tr.onclick = next;
  B.appendChild(tl); B.appendChild(tr);

  function next() {
    if (cur >= slides.length - 1) { if (D.next) location.href = D.next; return; }
    go(cur + 1);
  }
  function go(i) {
    i = Math.max(0, Math.min(slides.length - 1, i));
    slides[cur].classList.remove('cur');
    cur = i;
    var s = slides[cur];
    s.classList.add('cur');
    renderPanels(s);
    mountModels(s);
    math(s);
    fit(s);
    var last = cur === slides.length - 1;
    bar.querySelector('.cnt').textContent = (cur + 1) + ' / ' + slides.length;
    bar.querySelector('.pv').disabled = cur === 0;
    var nb = bar.querySelector('.nx');
    nb.textContent = last ? (D.next ? 'Next sub-module' : 'Next') : 'Next';
    nb.disabled = last && !D.next;
    bar.querySelector('.prog').style.width = (100 * cur / (slides.length - 1)) + '%';
    bar.querySelector('.ttl').textContent = (s._kick && s._kick !== chapTitle ? s._kick + ': ' : '') + (s._title ? s._title.replace(/<[^>]+>/g, '') : chapTitle);
    var sv = 0; sections.forEach(function (x) { if (x.i <= cur) sv = x.i; }); jump.value = String(sv);
    if (history.replaceState) history.replaceState(null, '', '#s=' + (cur + 1));
    fire('slideshown', { slide: s, index: cur });
    setTimeout(function () { fit(s); fire('slidefit'); }, 60);
  }
  Deck.go = go;

  document.addEventListener('keydown', function (e) {
    var tg = e.target.tagName;
    if (tg === 'INPUT' || tg === 'SELECT' || tg === 'TEXTAREA') return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ' || e.key === 'ArrowDown') { e.preventDefault(); next(); }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowUp') { e.preventDefault(); go(cur - 1); }
    else if (e.key === 'Home') go(0); else if (e.key === 'End') go(slides.length - 1);
    else if (e.key === 'f') toggleFs();
  });
  document.addEventListener('toggle', function (e) { if (e.target.tagName === 'DETAILS') setTimeout(function () { fit(slides[cur]); fire('slidefit'); }, 20); }, true);

  /* full screen and the hiding bar */
  var idle = null, barTimer = null;
  function toggleFs() {
    if (!document.fullscreenElement) { (H.requestFullscreen ? H.requestFullscreen() : Promise.reject()).catch(function () { B.classList.add('fsmode'); layout(); }); }
    else document.exitFullscreen();
  }
  document.addEventListener('fullscreenchange', function () {
    B.classList.toggle('fsmode', !!document.fullscreenElement);
    B.classList.remove('barhid');
    armHide(); setTimeout(function () { layout(); fire('slidefit'); }, 80);
  });
  function armHide(ms) {
    clearTimeout(idle);
    if (!B.classList.contains('fsmode')) return;
    idle = setTimeout(function () { B.classList.add('barhid'); }, ms || 2500);
  }
  document.addEventListener('mousemove', function (e) {
    if (Date.now() - lastTouch < 1500) return;
    if (!B.classList.contains('fsmode')) return;
    if (e.clientY > innerHeight - 70) { B.classList.remove('barhid'); clearTimeout(idle); }
    else armHide();
  });
  bar.addEventListener('touchstart', function () { clearTimeout(barTimer); clearTimeout(idle); }, { passive: true });

  /* touch: swipe, edge taps, middle tap toggles bar */
  var IGN = 'input, select, button, textarea, a, label, summary, canvas, svg, [contenteditable], [onclick], .toc, .quiz ol.opts li, .m3d, .sim .ctl, .scroller, .deckbar, .tnav';
  var ts = null;
  stage.addEventListener('touchstart', function (e) {
    if (e.touches.length !== 1) { ts = null; return; }
    var tgt = e.target;
    if (tgt.closest && tgt.closest(IGN)) { ts = null; return; }
    var tw = tgt.closest && tgt.closest('.tw, .eq');
    if (tw && tw.scrollWidth > tw.clientWidth + 1) { ts = null; return; }
    var t0 = e.touches[0]; ts = { x: t0.clientX, y: t0.clientY, t: Date.now() };
  }, { passive: true });
  stage.addEventListener('touchend', function (e) {
    if (!ts) return;
    var t1 = e.changedTouches[0], dx = t1.clientX - ts.x, dy = t1.clientY - ts.y, dt = Date.now() - ts.t;
    var s0 = ts; ts = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy) && dt < 900) { if (dx < 0) next(); else go(cur - 1); return; }
    if (Math.abs(dx) < 12 && Math.abs(dy) < 12 && dt < 500) {
      var sel = window.getSelection && String(window.getSelection()); if (sel) return;
      var fx = s0.x / innerWidth;
      if (fx < 0.22) go(cur - 1);
      else if (fx > 0.78) next();
      else if (B.classList.contains('fsmode')) {
        if (B.classList.contains('barhid')) { B.classList.remove('barhid'); clearTimeout(barTimer); barTimer = setTimeout(function () { B.classList.add('barhid'); }, 5000); }
        else B.classList.add('barhid');
      }
    }
  }, { passive: true });

  /* ---------- print / PDF ---------- */
  var printing = false;
  function prepareSync() {
    H.classList.add('printing'); printing = true;
    openSolutions(); markAnswers(true);
    renderPanels(deck);
    fire('deck:print'); selLabels(true);
    math(deck);
  }
  function fitAll() { slides.forEach(function (s) { fit(s); }); }
  Deck.preparePrint = function () {
    prepareSync();
    var p = window.Models3D ? window.Models3D.prepareAll() : Promise.resolve();
    return p.then(function () {
      return (document.fonts ? document.fonts.ready : Promise.resolve());
    }).then(function () {
      fitAll(); fire('slidefit');
      return new Promise(function (r) { requestAnimationFrame(function () { requestAnimationFrame(function () { fitAll(); fire('slidefit'); setTimeout(r, 120); }); }); });
    });
  };
  Deck.printPdf = function () {
    Deck.preparePrint().then(function () { setTimeout(function () { window.print(); }, 250); });
  };
  function undoPrint() {
    if (!printing) return;
    printing = false;
    H.classList.remove('printing'); closeSolutions(); markAnswers(false); selLabels(false);
    layout(); slides.forEach(function (s) { s.classList.remove('cur'); });
    slides[cur].classList.add('cur'); fit(slides[cur]); fire('slidefit');
  }
  Deck.undoPrint = undoPrint;
  window.addEventListener('beforeprint', function () { if (!printing) { prepareSync(); fitAll(); fire('slidefit'); } });
  window.addEventListener('afterprint', undoPrint);

  /* ---------- start ---------- */
  layout();
  var m = /s=(\d+)/.exec(location.hash);
  slides[0].classList.add('cur');
  go(m ? (+m[1] - 1) : 0);
  if (document.fonts) document.fonts.ready.then(function () { fit(slides[cur]); });
})();
