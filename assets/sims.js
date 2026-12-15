/* Simulators. Each SIMS[id](panel) builds its controls, charts and worked arithmetic. */
(function () {
  'use strict';
  var SIMS = window.SIMS = {};
  var R = String.raw;

  /* ---------- helpers ---------- */
  function q(r, s) { return r.querySelector(s); }
  function M(s) { return '\\(' + s + '\\)'; }
  function N(x, d) { // number for LaTeX with {,} thousands separator
    if (!isFinite(x)) return '\\infty';
    d = d == null ? 2 : d;
    var s = Math.abs(x).toFixed(d), p = s.split('.');
    p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, '{,}');
    return (x < 0 ? '-' : '') + p.join('.');
  }
  function T(x, d) { // plain text number with comma separator
    d = d == null ? 1 : d;
    var s = Math.abs(x).toFixed(d), p = s.split('.');
    p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (x < 0 ? '-' : '') + p.join('.');
  }
  function sl(id, label, min, max, step, val, unit) {
    return '<label>' + label + ' <span class="v" data-for="' + id + '"></span><input type="range" data-k="' + id + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '" data-u="' + (unit || '') + '"></label>';
  }
  function sel(id, label, opts, val) {
    return '<label>' + label + '<select data-k="' + id + '">' + opts.map(function (o) {
      var v = Array.isArray(o) ? o[0] : o, t = Array.isArray(o) ? o[1] : o;
      return '<option value="' + v + '"' + (String(v) === String(val) ? ' selected' : '') + '>' + t + '</option>';
    }).join('') + '</select></label>';
  }
  function frame(p, ctl, vis) {
    p.innerHTML = '<p class="st">' + (p.dataset.title || 'Try it') + '</p><div class="sg"><div class="ctl">' + ctl + '</div><div class="vis">' + vis + '</div><div class="work"></div></div>';
  }
  function vals(p) {
    var o = {};
    p.querySelectorAll('[data-k]').forEach(function (e) {
      var v = e.tagName === 'SELECT' ? e.value : +e.value;
      if (e.tagName === 'SELECT' && v !== '' && !isNaN(+v)) v = +v;
      o[e.dataset.k] = v;
      var lab = p.querySelector('span.v[data-for="' + e.dataset.k + '"]');
      if (lab) lab.textContent = (+e.value).toLocaleString('en-GB', { maximumFractionDigits: 3 }) + (e.dataset.u ? ' ' + e.dataset.u : '');
    });
    return o;
  }
  function bind(p, draw) {
    var run = function () { draw(vals(p)); if (window.mathify) window.mathify(p); };
    p.querySelectorAll('[data-k]').forEach(function (e) { e.addEventListener('input', run); });
    var t = null;
    document.addEventListener('slidefit', function () { if (!p.offsetParent) return; clearTimeout(t); t = setTimeout(function () { draw(vals(p)); if (window.mathify) window.mathify(p); }, 40); });
    document.addEventListener('deck:print', function () { draw(vals(p)); if (window.mathify) window.mathify(p); });
    run();
    return run;
  }
  function cv(c) {
    var w = Math.max(10, c.clientWidth || 500), h = Math.max(10, c.clientHeight || 200);
    var dpr = Math.min(3, Math.max(1.5, (window.devicePixelRatio || 1) * (window.DECK_SCALE || 1)));
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    var x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.clearRect(0, 0, w, h); x.font = '12px Roboto, Arial'; x.lineJoin = 'round';
    return { x: x, w: w, h: h };
  }
  function arrow(x, x0, y0, x1, y1, col, wdt) {
    var a = Math.atan2(y1 - y0, x1 - x0), L = 8;
    x.strokeStyle = x.fillStyle = col; x.lineWidth = wdt || 2;
    x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke();
    x.beginPath(); x.moveTo(x1, y1); x.lineTo(x1 - L * Math.cos(a - 0.4), y1 - L * Math.sin(a - 0.4)); x.lineTo(x1 - L * Math.cos(a + 0.4), y1 - L * Math.sin(a + 0.4)); x.closePath(); x.fill();
  }
  function plot(c, series, o) { // series: [{pts:[[x,y]], col, fill}] ; o: {xl, yl, xmin,xmax,ymin,ymax, marks}
    var g = cv(c), x = g.x, W = g.w, Hh = g.h, L = 46, Rm = 12, Tm = 10, Bm = 28;
    var xs = [], ys = [];
    series.forEach(function (s) { s.pts.forEach(function (p) { xs.push(p[0]); ys.push(p[1]); }); });
    var xmin = o.xmin != null ? o.xmin : Math.min.apply(0, xs), xmax = o.xmax != null ? o.xmax : Math.max.apply(0, xs);
    var ymin = o.ymin != null ? o.ymin : Math.min(0, Math.min.apply(0, ys)), ymax = o.ymax != null ? o.ymax : Math.max(0, Math.max.apply(0, ys));
    if (ymax - ymin < 1e-9) { ymax += 1; ymin -= 1; }
    var pad = (ymax - ymin) * 0.08; if (o.ymax == null) ymax += pad; if (o.ymin == null && ymin < 0) ymin -= pad;
    var X = function (v) { return L + (v - xmin) / (xmax - xmin) * (W - L - Rm); };
    var Y = function (v) { return Tm + (ymax - v) / (ymax - ymin) * (Hh - Tm - Bm); };
    x.strokeStyle = '#d9dde3'; x.lineWidth = 1; x.fillStyle = '#5a6270'; x.textAlign = 'right'; x.textBaseline = 'middle';
    var ty = nice(ymin, ymax, 4);
    ty.forEach(function (v) { x.beginPath(); x.moveTo(L, Y(v)); x.lineTo(W - Rm, Y(v)); x.stroke(); x.fillText(fmtAx(v), L - 4, Y(v)); });
    x.textAlign = 'center'; x.textBaseline = 'top';
    nice(xmin, xmax, 6).forEach(function (v) { x.fillText(fmtAx(v), X(v), Hh - Bm + 4); });
    if (ymin < 0 && ymax > 0) { x.strokeStyle = '#8a93a0'; x.beginPath(); x.moveTo(L, Y(0)); x.lineTo(W - Rm, Y(0)); x.stroke(); }
    series.forEach(function (s) {
      if (!s.pts.length) return;
      if (s.fill) {
        x.fillStyle = s.fill; x.beginPath(); x.moveTo(X(s.pts[0][0]), Y(0));
        s.pts.forEach(function (p) { x.lineTo(X(p[0]), Y(p[1])); }); x.lineTo(X(s.pts[s.pts.length - 1][0]), Y(0)); x.closePath(); x.fill();
      }
      x.strokeStyle = s.col; x.lineWidth = s.w || 2; if (s.dash) x.setLineDash(s.dash);
      x.beginPath(); s.pts.forEach(function (p, i) { if (i) x.lineTo(X(p[0]), Y(p[1])); else x.moveTo(X(p[0]), Y(p[1])); }); x.stroke(); x.setLineDash([]);
    });
    (o.marks || []).forEach(function (m) {
      x.fillStyle = m.col || '#1b1f24'; x.beginPath(); x.arc(X(m.x), Y(m.y), 4, 0, 7); x.fill();
      x.textAlign = m.al || 'left'; x.textBaseline = 'bottom'; x.font = '12px Roboto, Arial'; x.fillText(m.t, X(m.x) + (m.al === 'right' ? -6 : 6), Y(m.y) - 3);
    });
    x.fillStyle = '#5a6270'; x.textAlign = 'left'; x.textBaseline = 'top'; if (o.yl) x.fillText(o.yl, L + 4, Tm);
    x.textAlign = 'right'; x.textBaseline = 'bottom'; if (o.xl) x.fillText(o.xl, W - Rm, Hh - Bm - 2);
    return { X: X, Y: Y, x: x };
  }
  function nice(a, b, n) {
    var span = b - a, st = Math.pow(10, Math.floor(Math.log10(span / n))), e = span / n / st;
    st *= e > 5 ? 10 : e > 2 ? 5 : e > 1 ? 2 : 1;
    var out = [], v = Math.ceil(a / st) * st; for (; v <= b + 1e-9; v += st) out.push(+v.toFixed(10)); return out;
  }
  function fmtAx(v) { return Math.abs(v) >= 1000 ? T(v, 0) : (+v.toFixed(3)).toString(); }
  function chk(list) { return '<ul class="chk">' + list.map(function (c) { return '<li class="' + c[0] + '">' + c[1] + '</li>'; }).join('') + '</ul>'; }

  /* =====================================================================
     STRUCTURAL MECHANICS
     ===================================================================== */

  /* ---------- beam: reactions, SFD, BMD ---------- */
  SIMS.beam = function (p) {
    frame(p, sel('ty', 'Support', [['ss', 'Simply supported'], ['ca', 'Cantilever, fixed at left']], 'ss') +
      sl('L', 'Span L', 2, 10, 0.5, 6, 'm') + sl('P', 'Point load P', 0, 100, 5, 40, 'kN') + sl('a', 'Position of P, a', 0, 10, 0.25, 2, 'm') + sl('w', 'UDL w', 0, 30, 1, 10, 'kN/m'),
      '<canvas class="c0" style="height:118px"></canvas><canvas class="c1" style="height:125px;margin-top:4px"></canvas><canvas class="c2" style="height:125px;margin-top:4px"></canvas>');
    bind(p, function (v) {
      var L = v.L, P = v.P, a = Math.min(v.a, L), w = v.w, ss = v.ty === 'ss';
      var RA, RB = 0, MA = 0;
      if (ss) { RA = P * (L - a) / L + w * L / 2; RB = P * a / L + w * L / 2; }
      else { RA = P + w * L; MA = P * a + w * L * L / 2; }
      var n = 400, sf = [], bm = [], Mmax = 0, xm = 0;
      for (var i = 0; i <= n; i++) {
        var x = L * i / n, V, Mx;
        if (ss) { V = RA - w * x - (x > a ? P : 0); Mx = RA * x - w * x * x / 2 - (x > a ? P * (x - a) : 0); }
        else { V = RA - w * x - (x > a ? P : 0); Mx = -MA + RA * x - w * x * x / 2 - (x > a ? P * (x - a) : 0); }
        sf.push([x, V]); bm.push([x, Mx]);
        if (Math.abs(Mx) > Math.abs(Mmax) + 1e-9) { Mmax = Mx; xm = x; }
      }
      // beam sketch
      var g = cv(q(p, '.c0')), c = g.x, W = g.w, x0 = 40, x1 = W - 30, yb = 80, sx = function (x) { return x0 + (x1 - x0) * x / L; };
      c.fillStyle = '#8a93a0'; c.fillRect(x0, yb - 6, x1 - x0, 12);
      if (w > 0) { for (var k = 0; k <= 12; k++) arrow(c, sx(L * k / 12), yb - 34, sx(L * k / 12), yb - 8, '#1f5fbf', 1.3); c.strokeStyle = '#1f5fbf'; c.beginPath(); c.moveTo(x0, yb - 34); c.lineTo(x1, yb - 34); c.stroke(); c.fillStyle = '#1f5fbf'; c.textAlign = 'left'; c.fillText('w = ' + w + ' kN/m', x0 + 4, yb - 46); }
      if (P > 0) { arrow(c, sx(a), yb - 60, sx(a), yb - 8, '#c0392b', 2.5); c.fillStyle = '#c0392b'; c.textAlign = 'center'; c.fillText('P = ' + P + ' kN', sx(a), yb - 66); }
      c.fillStyle = '#1b1f24'; c.strokeStyle = '#1b1f24'; c.lineWidth = 1.5;
      if (ss) {
        c.beginPath(); c.moveTo(x0, yb + 6); c.lineTo(x0 - 10, yb + 24); c.lineTo(x0 + 10, yb + 24); c.closePath(); c.stroke();
        c.beginPath(); c.arc(x1, yb + 14, 7, 0, 7); c.stroke(); c.beginPath(); c.moveTo(x1 - 12, yb + 22); c.lineTo(x1 + 12, yb + 22); c.stroke();
        c.textAlign = 'center'; c.fillText('A', x0, yb + 36); c.fillText('B', x1, yb + 36);
      } else {
        c.fillRect(x0 - 10, yb - 30, 8, 60); c.textAlign = 'center'; c.fillText('A (fixed)', x0 + 10, yb + 36);
      }
      plot(q(p, '.c1'), [{ pts: sf, col: '#1f5fbf', fill: 'rgba(31,95,191,.12)' }], { xmin: 0, xmax: L, yl: 'Shear force (kN)' });
      plot(q(p, '.c2'), [{ pts: bm, col: '#c0392b', fill: 'rgba(192,57,43,.12)' }], { xmin: 0, xmax: L, yl: 'Bending moment (kN m)', xl: 'x (m)', marks: [{ x: xm, y: Mmax, t: 'M = ' + T(Mmax, 1) + ' kN m at x = ' + T(xm, 2) + ' m', al: xm > L * 0.6 ? 'right' : 'left' }] });
      var wk = '';
      if (ss) {
        wk += '<p>Take moments about A (clockwise positive):</p>';
        wk += '<p>' + M(R`R_B = \dfrac{P a + w L^2/2}{L} = \dfrac{${N(P, 0)}\times ${N(a)} + ${N(w, 0)}\times ${N(L, 1)}^2/2}{${N(L, 1)}} = ${N(RB)}\ \mathrm{kN}`) + '</p>';
        wk += '<p>Vertical equilibrium:</p><p>' + M(R`R_A = P + wL - R_B = ${N(P + w * L)} - ${N(RB)} = ${N(RA)}\ \mathrm{kN}`) + '</p>';
      } else {
        wk += '<p>Vertical equilibrium:</p><p>' + M(R`R_A = P + wL = ${N(P, 0)} + ${N(w, 0)}\times ${N(L, 1)} = ${N(RA)}\ \mathrm{kN}`) + '</p>';
        wk += '<p>Moment at the wall:</p><p>' + M(R`M_A = P a + \dfrac{w L^2}{2} = ${N(P * a)} + ${N(w * L * L / 2)} = ${N(MA)}\ \mathrm{kN\,m}`) + '</p>';
      }
      wk += '<p>Largest bending moment ' + M(R`|M|_{max} = ${N(Math.abs(Mmax))}\ \mathrm{kN\,m}`) + ' at ' + M(R`x = ${N(xm)}\ \mathrm{m}`) + (ss ? ', where the shear force changes sign.' : ', at the fixed end.') + '</p>';
      q(p, '.work').innerHTML = wk;
    });
  };

  /* ---------- section properties: T or I ---------- */
  SIMS.section = function (p) {
    frame(p, sel('ty', 'Section', [['T', 'T-section'], ['I', 'I-section (symmetric)']], 'T') +
      sl('b', 'Flange width b', 60, 400, 10, 200, 'mm') + sl('tf', 'Flange thickness', 6, 40, 1, 20, 'mm') + sl('hw', 'Web depth', 60, 500, 10, 200, 'mm') + sl('tw', 'Web thickness', 4, 30, 1, 12, 'mm'),
      '<canvas class="c0" style="height:330px"></canvas>');
    bind(p, function (v) {
      var b = v.b, tf = v.tf, hw = v.hw, tw = v.tw, I = v.ty === 'I';
      var parts = I ? [{ n: 'Bottom flange', A: b * tf, y: tf / 2, I0: b * tf * tf * tf / 12, Iy: tf * b * b * b / 12 },
      { n: 'Web', A: tw * hw, y: tf + hw / 2, I0: tw * hw * hw * hw / 12, Iy: hw * tw * tw * tw / 12 },
      { n: 'Top flange', A: b * tf, y: tf + hw + tf / 2, I0: b * tf * tf * tf / 12, Iy: tf * b * b * b / 12 }]
        : [{ n: 'Web', A: tw * hw, y: hw / 2, I0: tw * hw * hw * hw / 12, Iy: hw * tw * tw * tw / 12 },
        { n: 'Flange', A: b * tf, y: hw + tf / 2, I0: b * tf * tf * tf / 12, Iy: tf * b * b * b / 12 }];
      var D = I ? hw + 2 * tf : hw + tf, A = 0, Ay = 0, Iyy = 0;
      parts.forEach(function (s) { A += s.A; Ay += s.A * s.y; Iyy += s.Iy; });
      var yb = Ay / A, Ixx = 0;
      parts.forEach(function (s) { s.d = s.y - yb; s.Ad2 = s.A * s.d * s.d; Ixx += s.I0 + s.Ad2; });
      var r = Math.sqrt(Ixx / A), ry = Math.sqrt(Iyy / A), Zt = Ixx / (D - yb), Zb = Ixx / yb;
      // draw
      var g = cv(q(p, '.c0')), c = g.x, W = g.w, Hh = g.h, s = Math.min((W - 160) / b, (Hh - 40) / D), ox = W / 2, oy = Hh - 20;
      c.fillStyle = '#c9d6ea'; c.strokeStyle = '#1f5fbf'; c.lineWidth = 1.5;
      function rect(x, y, w2, h2) { c.fillRect(ox + x * s, oy - (y + h2) * s, w2 * s, h2 * s); c.strokeRect(ox + x * s, oy - (y + h2) * s, w2 * s, h2 * s); }
      if (I) { rect(-b / 2, 0, b, tf); rect(-tw / 2, tf, tw, hw); rect(-b / 2, tf + hw, b, tf); }
      else { rect(-tw / 2, 0, tw, hw); rect(-b / 2, hw, b, tf); }
      c.strokeStyle = '#c0392b'; c.setLineDash([6, 4]); c.beginPath(); c.moveTo(ox - b / 2 * s - 30, oy - yb * s); c.lineTo(ox + b / 2 * s + 30, oy - yb * s); c.stroke(); c.setLineDash([]);
      c.fillStyle = '#c0392b'; c.textAlign = 'left'; c.fillText('x', ox + b / 2 * s + 34, oy - yb * s + 4);
      c.fillText('centroid, ' + T(yb, 1) + ' mm above base', ox + Math.max(tw / 2 * s + 8, 10), oy - yb * s - 8);
      c.strokeStyle = '#5a6270'; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(ox, oy + 12); c.lineTo(ox, oy - D * s - 12); c.stroke(); c.setLineDash([]);
      c.fillStyle = '#5a6270'; c.fillText('y', ox + 4, oy - D * s - 6);
      var wk = '<div class="tw"><table><tr><th>Part</th><th class="r">' + M(R`A\ (\mathrm{mm^2})`) + '</th><th class="r">' + M('y\\ (\\mathrm{mm})') + '</th><th class="r">' + M('Ay') + '</th></tr>' +
        parts.map(function (s) { return '<tr><td>' + s.n + '</td><td class="r">' + T(s.A, 0) + '</td><td class="r">' + T(s.y, 1) + '</td><td class="r">' + T(s.A * s.y, 0) + '</td></tr>'; }).join('') +
        '<tr><td><b>Sum</b></td><td class="r">' + T(A, 0) + '</td><td></td><td class="r">' + T(Ay, 0) + '</td></tr></table></div>';
      wk += '<p>' + M(R`\bar y = \dfrac{\sum A y}{\sum A} = \dfrac{${N(Ay, 0)}}{${N(A, 0)}} = ${N(yb, 1)}\ \mathrm{mm}`) + '</p>';
      wk += '<p>' + M(R`I_{xx} = \sum\left(I_0 + A d^2\right) = ${N(Ixx / 1e6, 2)}\times 10^{6}\ \mathrm{mm^4}`) + '</p>';
      wk += '<p>' + M(R`r_x = \sqrt{I_{xx}/A} = ${N(r, 1)}\ \mathrm{mm}, \quad r_y = ${N(ry, 1)}\ \mathrm{mm}`) + '</p>';
      wk += '<p>' + M(R`Z_{top} = \dfrac{I_{xx}}{y_{top}} = ${N(Zt / 1e3, 1)}\times 10^{3}\ \mathrm{mm^3}, \quad Z_{bot} = ${N(Zb / 1e3, 1)}\times 10^{3}\ \mathrm{mm^3}`) + '</p>';
      q(p, '.work').innerHTML = wk;
    });
  };

  /* ---------- truss solver (method of joints as a linear system) ---------- */
  function solve(A, b) { // Gaussian elimination with partial pivoting
    var n = b.length, M2 = A.map(function (r, i) { return r.concat([b[i]]); });
    for (var c = 0; c < n; c++) {
      var piv = c; for (var r = c + 1; r < n; r++) if (Math.abs(M2[r][c]) > Math.abs(M2[piv][c])) piv = r;
      if (Math.abs(M2[piv][c]) < 1e-12) return null;
      var tmp = M2[c]; M2[c] = M2[piv]; M2[piv] = tmp;
      for (r = 0; r < n; r++) if (r !== c) { var f = M2[r][c] / M2[c][c]; for (var k = c; k <= n; k++) M2[r][k] -= f * M2[c][k]; }
    }
    return M2.map(function (r, i) { return r[n] / r[i]; });
  }
  SIMS.truss = function (p) {
    frame(p, sel('ty', 'Truss type', [['pratt', 'Pratt (diagonals slope to centre, down)'], ['howe', 'Howe (diagonals slope to centre, up)'], ['warren', 'Warren (no verticals)']], 'pratt') +
      sel('np', 'Panels', [[4, '4 panels'], [6, '6 panels']], 4) + sl('L', 'Span', 6, 24, 1, 12, 'm') + sl('h', 'Height', 1, 4, 0.25, 2, 'm') + sl('P', 'Load at each bottom inner joint', 0, 60, 5, 20, 'kN'),
      '<canvas class="c0" style="height:300px"></canvas>');
    bind(p, function (v) {
      var n = v.np, L = v.L, h = v.h, P = v.P, d = L / n, nodes = [], mem = [], i;
      for (i = 0; i <= n; i++) nodes.push([i * d, 0]);            // bottom 0..n
      if (v.ty === 'warren') { for (i = 0; i < n; i++) nodes.push([(i + 0.5) * d, h]); }
      else { for (i = 1; i < n; i++) nodes.push([i * d, h]); }
      var top = function (i) { return v.ty === 'warren' ? n + 1 + i : n + i; }; // top index (warren i=0..n-1 ; others i=1..n-1)
      for (i = 0; i < n; i++) mem.push([i, i + 1]);
      if (v.ty === 'warren') {
        for (i = 0; i < n - 1; i++) mem.push([top(i), top(i + 1)]);
        for (i = 0; i < n; i++) { mem.push([i, top(i)]); mem.push([top(i), i + 1]); }
      } else {
        for (i = 1; i < n - 1; i++) mem.push([top(i), top(i + 1)]);
        mem.push([0, top(1)]); mem.push([top(n - 1), n]);
        for (i = 1; i < n; i++) mem.push([i, top(i)]);
        var half = n / 2;
        for (i = 1; i < n - 1; i++) {
          // diagonal in panel between x=i*d and (i+1)*d
          var leftHalf = i < half;
          if (v.ty === 'pratt') mem.push(leftHalf ? [top(i), i + 1] : [i, top(i + 1)]);
          else mem.push(leftHalf ? [i, top(i + 1)] : [top(i), i + 1]);
        }
      }
      var J = nodes.length, m = mem.length, nu = m + 3;
      var A = [], b = [];
      for (i = 0; i < 2 * J; i++) { A.push(new Array(nu).fill(0)); b.push(0); }
      mem.forEach(function (e, k) {
        var a = nodes[e[0]], c2 = nodes[e[1]], dx = c2[0] - a[0], dy = c2[1] - a[1], len = Math.hypot(dx, dy);
        e.len = len;
        A[2 * e[0]][k] += dx / len; A[2 * e[0] + 1][k] += dy / len;
        A[2 * e[1]][k] -= dx / len; A[2 * e[1] + 1][k] -= dy / len;
      });
      A[0][m] = 1; A[1][m + 1] = 1; A[2 * n + 1][m + 2] = 1; // pin at 0 (Rx, Ry), roller at n (Ry)
      for (i = 1; i < n; i++) b[2 * i + 1] = P; // loads downward: sum = 0 -> forces + reactions = -load ... rearranged
      // equilibrium: sum(member forces) + reactions + external = 0 -> A f = -ext ; external = -P (down) so -ext = +P
      var f = solve(A, b);
      var g = cv(q(p, '.c0')), c = g.x, W = g.w, Hh = g.h;
      if (!f || 2 * J !== nu) { c.fillText('Truss is not statically determinate: m + r = ' + nu + ', 2j = ' + 2 * J, 20, 30); q(p, '.work').innerHTML = ''; return; }
      var s = Math.min((W - 80) / L, (Hh - 110) / h), ox = 40, oy = Hh - 60;
      var X = function (pt) { return ox + pt[0] * s; }, Y = function (pt) { return oy - pt[1] * s; };
      var fmax = 1e-9; for (i = 0; i < m; i++) fmax = Math.max(fmax, Math.abs(f[i]));
      mem.forEach(function (e, k) {
        var F = f[k], a = nodes[e[0]], c2 = nodes[e[1]], z = Math.abs(F) < 1e-6;
        c.strokeStyle = z ? '#9aa3ae' : (F > 0 ? '#c0392b' : '#1f5fbf');
        c.lineWidth = z ? 1.5 : 2 + 5 * Math.abs(F) / fmax; if (z) c.setLineDash([5, 4]);
        c.beginPath(); c.moveTo(X(a), Y(a)); c.lineTo(X(c2), Y(c2)); c.stroke(); c.setLineDash([]);
        var mx = (X(a) + X(c2)) / 2, my = (Y(a) + Y(c2)) / 2;
        c.font = '11px Roboto, Arial'; var t = z ? '0' : T(Math.abs(F), 1) + (F > 0 ? ' T' : ' C');
        var tw2 = c.measureText(t).width; c.fillStyle = 'rgba(255,255,255,.9)'; c.fillRect(mx - tw2 / 2 - 2, my - 7, tw2 + 4, 14);
        c.fillStyle = z ? '#5a6270' : (F > 0 ? '#c0392b' : '#1f5fbf'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, mx, my);
      });
      c.fillStyle = '#1b1f24'; nodes.forEach(function (pt) { c.beginPath(); c.arc(X(pt), Y(pt), 3.5, 0, 7); c.fill(); });
      for (i = 1; i < n; i++) if (P > 0) arrow(c, X(nodes[i]), Y(nodes[i]) + 6, X(nodes[i]), Y(nodes[i]) + 36, '#1b1f24', 1.8);
      c.strokeStyle = '#1b1f24'; c.lineWidth = 1.5;
      var A0 = nodes[0], An = nodes[n];
      c.beginPath(); c.moveTo(X(A0), Y(A0) + 4); c.lineTo(X(A0) - 10, Y(A0) + 22); c.lineTo(X(A0) + 10, Y(A0) + 22); c.closePath(); c.stroke();
      c.beginPath(); c.arc(X(An), Y(An) + 12, 7, 0, 7); c.stroke();
      c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.fillStyle = '#c0392b'; c.fillText('Red: tension (T)', 10, 16); c.fillStyle = '#1f5fbf'; c.fillText('Blue: compression (C)', 120, 16); c.fillStyle = '#5a6270'; c.fillText('Dashed: zero-force member', 270, 16);
      var RA = f[m + 1], RB = f[m + 2];
      // joint A: members at node 0
      var atA = []; mem.forEach(function (e, k) { if (e[0] === 0 || e[1] === 0) atA.push(k); });
      var diag = atA.filter(function (k) { var e = mem[k]; return nodes[e[0]][1] !== nodes[e[1]][1]; })[0], bot = atA.filter(function (k) { return k !== diag; })[0];
      var e = mem[diag], other = nodes[e[0] === 0 ? e[1] : e[0]], th = Math.atan2(other[1], other[0]);
      var wk = '<p>Check: ' + M(R`m + r = ${m} + 3 = ${m + 3} = 2j = ${2 * J}`) + ', so the truss is statically determinate.</p>';
      wk += '<p>Reactions by symmetry: ' + M(R`R_A = R_B = \dfrac{${n - 1}\times ${N(P, 0)}}{2} = ${N(RA, 1)}\ \mathrm{kN}`) + '</p>';
      wk += '<p>Joint A, with ' + M(R`\theta = \tan^{-1}(h/x) = ${N(th * 180 / Math.PI, 1)}^\circ`) + ':</p>';
      wk += '<p>' + M(R`\sum F_y = 0:\ R_A + F_{AD}\sin\theta = 0 \Rightarrow F_{AD} = -\dfrac{${N(RA, 1)}}{${N(Math.sin(th), 3)}} = ${N(f[diag], 1)}\ \mathrm{kN}`) + ' (' + (f[diag] < 0 ? 'compression' : 'tension') + ')</p>';
      wk += '<p>' + M(R`\sum F_x = 0:\ F_{AB} + F_{AD}\cos\theta = 0 \Rightarrow F_{AB} = ${N(f[bot], 1)}\ \mathrm{kN}`) + ' (' + (f[bot] > 0 ? 'tension' : 'compression') + ')</p>';
      wk += '<p class="mut">Sign rule: a positive force pulls on the joint, so it is tension.</p>';
      q(p, '.work').innerHTML = wk;
    });
  };

  /* ---------- friction on an incline ---------- */
  SIMS.incline = function (p) {
    frame(p, sl('m', 'Mass of the block', 5, 200, 5, 50, 'kg') + sl('th', 'Slope angle', 0, 50, 1, 20, '°') + sl('mus', 'Static friction coefficient', 0.1, 0.9, 0.05, 0.4, '') + sl('muk', 'Kinetic friction coefficient', 0.05, 0.8, 0.05, 0.3, '') + sl('P', 'Push up the slope, P', 0, 800, 10, 0, 'N'),
      '<canvas class="c0" style="height:320px"></canvas>');
    bind(p, function (v) {
      var g0 = 9.81, W = v.m * g0, th = v.th * Math.PI / 180, Nn = W * Math.cos(th), Ws = W * Math.sin(th);
      var muk = Math.min(v.muk, v.mus);
      var need = Ws - v.P;              // friction needed up the slope (+) to hold
      var Fmax = v.mus * Nn, state, F, acc = 0;
      if (Math.abs(need) <= Fmax) { state = 'stays at rest'; F = need; }
      else { F = Math.sign(need) * muk * Nn; acc = (need - F) / v.m; state = need > 0 ? 'slides down the slope' : 'moves up the slope'; }
      var g = cv(q(p, '.c0')), c = g.x, Wd = g.w, Hh = g.h;
      var bx = 60, by = Hh - 40, len = Math.min(Wd - 120, 420);
      c.fillStyle = '#e8ebef'; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + len, by); c.lineTo(bx + len, by - len * Math.tan(th)); c.closePath(); c.fill();
      c.strokeStyle = '#8a93a0'; c.stroke();
      var cx = bx + len * 0.55, cy = by - len * 0.55 * Math.tan(th);
      c.save(); c.translate(cx, cy); c.rotate(-th);
      c.fillStyle = '#c9d6ea'; c.strokeStyle = '#1f5fbf'; c.fillRect(-30, -40, 60, 40); c.strokeRect(-30, -40, 60, 40);
      c.restore();
      var gx = cx - 20 * Math.sin(th), gy = cy - 20 * Math.cos(th), sc = 90 / Math.max(W, 1);
      arrow(c, gx, gy, gx, gy + W * sc, '#1b1f24', 2); c.fillStyle = '#1b1f24'; c.fillText('W = ' + T(W, 0) + ' N', gx + 6, gy + W * sc);
      arrow(c, gx, gy, gx - Nn * sc * Math.sin(th), gy - Nn * sc * Math.cos(th), '#1e7d45', 2); c.fillStyle = '#1e7d45'; c.fillText('N = ' + T(Nn, 0) + ' N', gx - Nn * sc * Math.sin(th) + 6, gy - Nn * sc * Math.cos(th));
      if (Math.abs(F) > 0.5) { var fx = Math.cos(th) * F * sc, fy = -Math.sin(th) * F * sc; arrow(c, cx, cy, cx - fx, cy - fy, '#c0392b', 2); c.fillStyle = '#c0392b'; c.fillText('F = ' + T(Math.abs(F), 0) + ' N', cx - fx - 40, cy - fy - 8); }
      if (v.P > 0) { var px = Math.cos(th) * v.P * sc, py = -Math.sin(th) * v.P * sc; arrow(c, cx + 40 * Math.cos(th), cy - 40 * Math.sin(th) + 0, cx + 40 * Math.cos(th) + px, cy - 40 * Math.sin(th) + py, '#b26a00', 2); c.fillStyle = '#b26a00'; c.fillText('P', cx + 44 * Math.cos(th) + px, cy - 40 * Math.sin(th) + py - 6); }
      c.fillStyle = '#1b1f24'; c.font = '13px Roboto, Arial'; c.fillText('The block ' + state + '.', 14, 18);
      var wk = '<p>' + M(R`N = mg\cos\theta = ${N(W, 1)}\times\cos ${v.th}^\circ = ${N(Nn, 1)}\ \mathrm{N}`) + '</p>';
      wk += '<p>' + M(R`mg\sin\theta = ${N(Ws, 1)}\ \mathrm{N}`) + '</p>';
      wk += '<p>Friction needed to hold: ' + M(R`F = mg\sin\theta - P = ${N(need, 1)}\ \mathrm{N}`) + '</p>';
      wk += '<p>Largest friction available: ' + M(R`F_{max} = \mu_s N = ${N(v.mus)}\times ${N(Nn, 1)} = ${N(Fmax, 1)}\ \mathrm{N}`) + '</p>';
      wk += Math.abs(need) <= Fmax ? '<p>' + M(R`|F| \le F_{max}`) + ', so the block stays put.</p>'
        : '<p>' + M(R`|F| > F_{max}`) + ', so it slides and kinetic friction ' + M(R`\mu_k N = ${N(muk * Nn, 1)}\ \mathrm{N}`) + ' acts. ' + M(R`a = ${N(Math.abs(acc), 2)}\ \mathrm{m/s^2}`) + '</p>';
      wk += '<p>Angle of repose: ' + M(R`\phi = \tan^{-1}\mu_s = ${N(Math.atan(v.mus) * 180 / Math.PI, 1)}^\circ`) + '</p>';
      q(p, '.work').innerHTML = wk;
    });
  };

  /* ---------- oscillations: pendulum and mass-spring-damper ---------- */
  SIMS.shm = function (p) {
    frame(p, sel('ty', 'System', [['sp', 'Mass on a spring with damping'], ['pe', 'Simple pendulum']], 'sp') +
      sl('m', 'Mass m', 0.5, 50, 0.5, 10, 'kg') + sl('k', 'Spring stiffness k', 100, 20000, 100, 4000, 'N/m') + sl('z', 'Damping ratio', 0, 0.5, 0.01, 0.05, '') + sl('L', 'Pendulum length', 0.1, 5, 0.05, 1, 'm') + sl('x0', 'Start displacement', 5, 100, 5, 40, 'mm'),
      '<canvas class="c0" style="height:300px"></canvas>');
    bind(p, function (v) {
      var g0 = 9.81, wn, fn, Tn, wd, z = v.ty === 'sp' ? v.z : 0, pts = [];
      if (v.ty === 'sp') wn = Math.sqrt(v.k / v.m); else wn = Math.sqrt(g0 / v.L);
      fn = wn / (2 * Math.PI); Tn = 1 / fn; wd = wn * Math.sqrt(Math.max(0, 1 - z * z));
      var tmax = 5 * Tn;
      for (var i = 0; i <= 600; i++) { var t = tmax * i / 600; pts.push([t, v.x0 * Math.exp(-z * wn * t) * (Math.cos(wd * t) + z * wn / (wd || 1) * Math.sin(wd * t))]); }
      var env = [], env2 = [];
      if (z > 0) for (i = 0; i <= 100; i++) { var tt = tmax * i / 100; env.push([tt, v.x0 * Math.exp(-z * wn * tt)]); env2.push([tt, -v.x0 * Math.exp(-z * wn * tt)]); }
      plot(q(p, '.c0'), [{ pts: pts, col: '#1f5fbf' }, { pts: env, col: '#c0392b', dash: [5, 4], w: 1.2 }, { pts: env2, col: '#c0392b', dash: [5, 4], w: 1.2 }], { xmin: 0, xmax: tmax, ymin: -v.x0 * 1.1, ymax: v.x0 * 1.1, yl: 'Displacement (mm)', xl: 'time (s)' });
      var wk = v.ty === 'sp'
        ? '<p>' + M(R`\omega_n = \sqrt{k/m} = \sqrt{${N(v.k, 0)}/${N(v.m, 1)}} = ${N(wn, 2)}\ \mathrm{rad/s}`) + '</p>'
        : '<p>' + M(R`\omega_n = \sqrt{g/L} = \sqrt{9.81/${N(v.L, 2)}} = ${N(wn, 2)}\ \mathrm{rad/s}`) + '</p>';
      wk += '<p>' + M(R`f_n = \dfrac{\omega_n}{2\pi} = ${N(fn, 3)}\ \mathrm{Hz}, \quad T = \dfrac{1}{f_n} = ${N(Tn, 3)}\ \mathrm{s}`) + '</p>';
      if (v.ty === 'sp') {
        wk += '<p>' + M(R`\omega_d = \omega_n\sqrt{1-\zeta^2} = ${N(wd, 2)}\ \mathrm{rad/s}`) + '</p>';
        if (z > 0) wk += '<p>Each cycle the amplitude falls by the factor ' + M(R`e^{-2\pi\zeta/\sqrt{1-\zeta^2}} = ${N(Math.exp(-2 * Math.PI * z / Math.sqrt(1 - z * z)), 3)}`) + '</p>';
        wk += '<p>Critical damping ' + M(R`c_c = 2\sqrt{km} = ${N(2 * Math.sqrt(v.k * v.m), 0)}\ \mathrm{N\,s/m}`) + '</p>';
      } else wk += '<p class="mut">The mass and the damping sliders do not affect a simple pendulum: its period depends only on length and g (small swings).</p>';
      q(p, '.work').innerHTML = wk;
    });
  };

  /* ---------- tensile test of a reinforcing bar ---------- */
  SIMS.tensile = function (p) {
    frame(p, sel('d', 'Bar diameter', [[8, '8 mm'], [10, '10 mm'], [12, '12 mm'], [16, '16 mm'], [20, '20 mm'], [25, '25 mm']], 12) +
      sl('F', 'Applied load F', 0, 300, 1, 40, 'kN') + sl('L0', 'Gauge length', 50, 1000, 10, 200, 'mm') + sel('gr', 'Steel grade', [[500, 'B500 (fy = 500 MPa)'], [400, 'B400 (fy = 400 MPa)']], 500),
      '<canvas class="c0" style="height:300px"></canvas>');
    bind(p, function (v) {
      var E = 200000, A = Math.PI * v.d * v.d / 4, s = v.F * 1000 / A, fy = v.gr, fu = fy * 1.15, ey = fy / E;
      var curve = [[0, 0], [ey * 100, fy], [2.5, fy], [4, fy + (fu - fy) * 0.55], [7, fu * 0.995], [10, fu], [13, fu * 0.93]];
      var e, state;
      if (s <= fy) { e = s / E; state = 'elastic: the bar returns to its length when unloaded'; }
      else if (s < fu) { e = 0.025 + (s - fy) / (fu - fy) * 0.075; state = 'plastic: permanent stretch'; }
      else { e = NaN; state = 'beyond the tensile strength: the bar necks and breaks'; }
      var marks = isFinite(e) ? [{ x: e * 100, y: s, t: T(s, 0) + ' MPa', col: '#c0392b' }] : [];
      plot(q(p, '.c0'), [{ pts: curve, col: '#1f5fbf' }], { xmin: 0, xmax: 13, ymin: 0, ymax: fu * 1.12, yl: 'Stress (MPa)', xl: 'strain (%)', marks: marks });
      var wk = '<p>' + M(R`A = \dfrac{\pi d^2}{4} = \dfrac{\pi\times ${v.d}^2}{4} = ${N(A, 1)}\ \mathrm{mm^2}`) + '</p>';
      wk += '<p>' + M(R`\sigma = \dfrac{F}{A} = \dfrac{${N(v.F * 1000, 0)}}{${N(A, 1)}} = ${N(s, 1)}\ \mathrm{MPa}`) + '</p>';
      if (s <= fy) {
        wk += '<p>' + M(R`\varepsilon = \dfrac{\sigma}{E} = \dfrac{${N(s, 1)}}{200{,}000} = ${N(e * 1e6, 0)}\times 10^{-6}`) + '</p>';
        wk += '<p>' + M(R`\Delta L = \varepsilon L_0 = ${N(e * v.L0, 3)}\ \mathrm{mm}`) + '</p>';
      }
      wk += '<p>State: ' + state + '.</p><p>Yield load ' + M(R`F_y = f_y A = ${N(fy * A / 1000, 1)}\ \mathrm{kN}`) + '</p>';
      q(p, '.work').innerHTML = wk;
    });
  };

  /* =====================================================================
     SOLAR
     ===================================================================== */
  var MOD = { P: 550, Voc: 49.6, Vmp: 41.6, Isc: 14.0, Imp: 13.2, bV: -0.27, gP: -0.35, aI: 0.05, cells: 144 };

  SIMS.pvsize = function (p) {
    frame(p, sl('E', 'Daily energy need', 500, 30000, 100, 6000, 'Wh/day') + sl('psh', 'Peak sun hours (worst month)', 3.5, 6.5, 0.1, 4.8, 'h') +
      sl('pr', 'Performance ratio', 0.6, 0.85, 0.01, 0.75, '') + sel('Vs', 'Battery bank voltage', [[12, '12 V'], [24, '24 V'], [48, '48 V']], 48) +
      sl('days', 'Days of autonomy', 0.5, 4, 0.5, 1.5, 'days') + sel('bt', 'Battery type', [['li', 'Lithium iron phosphate (DoD 80%)'], ['pb', 'Lead-acid, deep cycle (DoD 50%)']], 'li') +
      sl('Pk', 'Largest load running at once', 200, 10000, 100, 2500, 'W'),
      '<canvas class="c0" style="height:260px"></canvas>');
    bind(p, function (v) {
      var dod = v.bt === 'li' ? 0.8 : 0.5, eb = v.bt === 'li' ? 0.95 : 0.85;
      var Parr = v.E / (v.psh * v.pr), n = Math.ceil(Parr / MOD.P), Pins = n * MOD.P;
      var Ah = v.E * v.days / (v.Vs * dod * eb), Inv = v.Pk * 1.25;
      var Ic = Pins / v.Vs * 1.25;
      var daily = Pins * v.psh * v.pr;
      var bars = [['Need', v.E, '#8a93a0'], ['Array output', daily, '#1f5fbf']];
      var g = cv(q(p, '.c0')), c = g.x, W = g.w, Hh = g.h, mx = Math.max(v.E, daily) * 1.15, bw = 90;
      bars.forEach(function (b, i) { var hh = (Hh - 60) * b[1] / mx, x0 = 70 + i * (bw + 50); c.fillStyle = b[2]; c.fillRect(x0, Hh - 30 - hh, bw, hh); c.fillStyle = '#1b1f24'; c.textAlign = 'center'; c.fillText(b[0], x0 + bw / 2, Hh - 14); c.fillText(T(b[1], 0) + ' Wh', x0 + bw / 2, Hh - 36 - hh); });
      var x2 = 70 + 2 * (bw + 50); c.textAlign = 'left'; c.fillStyle = '#1b1f24'; c.font = '14px Roboto, Arial';
      [['Modules', n + ' x ' + MOD.P + ' Wp = ' + T(Pins / 1000, 2) + ' kWp'], ['Battery', T(Ah, 0) + ' Ah at ' + v.Vs + ' V'], ['Stored energy', T(Ah * v.Vs / 1000, 1) + ' kWh'], ['Inverter', 'at least ' + T(Inv / 1000, 2) + ' kW'], ['Charge controller', 'at least ' + T(Ic, 0) + ' A']].forEach(function (r, i) { c.fillStyle = '#5a6270'; c.fillText(r[0], x2, 34 + i * 40); c.fillStyle = '#1f5fbf'; c.fillText(r[1], x2, 52 + i * 40); });
      var wk = '<p>' + M(R`P_{array} = \dfrac{E}{PSH\times PR} = \dfrac{${N(v.E, 0)}}{${N(v.psh, 1)}\times ${N(v.pr)}} = ${N(Parr, 0)}\ \mathrm{Wp}`) + '</p>';
      wk += '<p>' + M(R`N = \left\lceil \dfrac{${N(Parr, 0)}}{${MOD.P}} \right\rceil = ${n}\ \text{modules}`) + '</p>';
      wk += '<p>' + M(R`C = \dfrac{E\times d}{V\times DoD\times\eta_b} = \dfrac{${N(v.E, 0)}\times ${N(v.days, 1)}}{${v.Vs}\times ${N(dod)}\times ${N(eb)}} = ${N(Ah, 0)}\ \mathrm{Ah}`) + '</p>';
      wk += '<p>' + M(R`P_{inv} \ge 1.25\times ${N(v.Pk, 0)} = ${N(Inv, 0)}\ \mathrm{W}`) + '</p>';
      wk += '<p>' + M(R`I_{cc} \ge 1.25\times\dfrac{P_{array}}{V} = 1.25\times\dfrac{${N(Pins, 0)}}{${v.Vs}} = ${N(Ic, 0)}\ \mathrm{A}`) + '</p>';
      var ck = [];
      ck.push(v.Vs === 12 && Pins > 1500 ? ['wa', 'At 12 V the currents are large. Use 24 V or 48 V above about 1.5 kWp.'] : ['ok', 'Bank voltage suits the array size.']);
      ck.push(v.bt === 'pb' && v.days > 2 ? ['wa', 'A lead-acid bank for more than 2 days is heavy and slow to recharge.'] : ['ok', 'Autonomy is reasonable.']);
      q(p, '.work').innerHTML = wk + chk(ck);
    });
  };

  function ivCurve(G, Tc) { // simple single-diode-like curve fitted to datasheet points
    var Isc = MOD.Isc * G / 1000 * (1 + MOD.aI / 100 * (Tc - 25));
    var Voc = MOD.Voc * (1 + MOD.bV / 100 * (Tc - 25)) + 0.0257 * 72 * Math.log(Math.max(G, 1) / 1000) * 1.2;
    var Vmp = MOD.Vmp * Voc / MOD.Voc, Imp = MOD.Imp / MOD.Isc * Isc;
    var a = (Vmp - Voc) / Math.log(1 - Imp / Isc);
    var pts = [], pp = [], best = [0, 0, 0];
    for (var i = 0; i <= 200; i++) {
      var V = Voc * i / 200, I = Math.max(0, Isc * (1 - Math.exp((V - Voc) / a)));
      pts.push([V, I]); pp.push([V, V * I]); if (V * I > best[2]) best = [V, I, V * I];
    }
    return { iv: pts, pv: pp, Voc: Voc, Isc: Isc, mpp: best };
  }
  SIMS.string = function (p) {
    frame(p, sl('ns', 'Modules in series', 8, 28, 1, 18, '') + sl('Tmin', 'Lowest cell temperature (dawn)', 0, 25, 1, 10, '°C') + sl('Tmax', 'Highest cell temperature', 45, 80, 1, 70, '°C') +
      sel('Vmax', 'Inverter maximum DC voltage', [[1000, '1,000 V'], [1100, '1,100 V'], [1500, '1,500 V']], 1100) + sl('mlo', 'MPPT range, lower end', 150, 600, 10, 200, 'V') + sl('mhi', 'MPPT range, upper end', 500, 1300, 10, 850, 'V') +
      sl('G', 'Irradiance for the curve', 100, 1100, 50, 1000, 'W/m²'),
      '<canvas class="c0" style="height:300px"></canvas>');
    bind(p, function (v) {
      var VocCold = MOD.Voc * (1 + MOD.bV / 100 * (v.Tmin - 25)), VmpHot = MOD.Vmp * (1 + (MOD.bV - 0.05) / 100 * (v.Tmax - 25)), VmpCold = MOD.Vmp * (1 + MOD.bV / 100 * (v.Tmin - 25));
      var sVoc = v.ns * VocCold, sVmpH = v.ns * VmpHot, sVmpC = v.ns * VmpCold;
      var nmax = Math.floor(v.Vmax / VocCold), nmin = Math.ceil(v.mlo / VmpHot);
      var cur = ivCurve(v.G, 25 + (v.Tmax - 25) * v.G / 1000);
      var iv = cur.iv.map(function (q2) { return [q2[0] * v.ns, q2[1]]; }), pv = cur.pv.map(function (q2) { return [q2[0] * v.ns, q2[1] * v.ns / 1000]; });
      var pl = plot(q(p, '.c0'), [{ pts: iv, col: '#1f5fbf' }], { xmin: 0, xmax: Math.max(v.Vmax, sVoc) * 1.05, ymin: 0, ymax: MOD.Isc * 1.2, yl: 'String current (A), blue;  power (kW), red', xl: 'string voltage (V)' });
      var x = pl.x, pmax = Math.max.apply(0, pv.map(function (q2) { return q2[1]; })) || 1;
      x.strokeStyle = '#c0392b'; x.lineWidth = 2; x.beginPath(); pv.forEach(function (q2, i) { var yy = pl.Y(q2[1] / pmax * MOD.Isc * 1.05); if (i) x.lineTo(pl.X(q2[0]), yy); else x.moveTo(pl.X(q2[0]), yy); }); x.stroke();
      x.fillStyle = 'rgba(30,125,69,.10)'; x.fillRect(pl.X(v.mlo), pl.Y(MOD.Isc * 1.2), pl.X(v.mhi) - pl.X(v.mlo), pl.Y(0) - pl.Y(MOD.Isc * 1.2));
      x.strokeStyle = '#c0392b'; x.setLineDash([6, 4]); x.beginPath(); x.moveTo(pl.X(v.Vmax), pl.Y(0)); x.lineTo(pl.X(v.Vmax), pl.Y(MOD.Isc * 1.2)); x.stroke(); x.setLineDash([]);
      x.fillStyle = '#c0392b'; x.textAlign = 'right'; x.fillText('inverter limit', pl.X(v.Vmax) - 4, pl.Y(MOD.Isc * 1.12));
      x.fillStyle = '#1e7d45'; x.textAlign = 'left'; x.fillText('MPPT window', pl.X(v.mlo) + 4, pl.Y(MOD.Isc * 0.98));
      x.fillStyle = '#1b1f24'; x.fillText('MPP ' + T(cur.mpp[2] * v.ns / 1000, 2) + ' kW', pl.X(cur.mpp[0] * v.ns) + 6, pl.Y(cur.mpp[1]) + 14);
      var wk = '<p>Module: ' + M(R`V_{oc} = ${MOD.Voc}\ \mathrm{V},\ V_{mp} = ${MOD.Vmp}\ \mathrm{V},\ \beta_{V} = ${MOD.bV}\ \%/^\circ\mathrm{C}`) + '</p>';
      wk += '<p>' + M(R`V_{oc,cold} = ${MOD.Voc}\left[1 + \tfrac{${MOD.bV}}{100}(${v.Tmin} - 25)\right] = ${N(VocCold, 2)}\ \mathrm{V}`) + '</p>';
      wk += '<p>' + M(R`n_{max} = \left\lfloor \dfrac{${N(v.Vmax, 0)}}{${N(VocCold, 2)}} \right\rfloor = ${nmax}`) + '</p>';
      wk += '<p>' + M(R`V_{mp,hot} = ${N(VmpHot, 2)}\ \mathrm{V} \Rightarrow n_{min} = \left\lceil \dfrac{${v.mlo}}{${N(VmpHot, 2)}} \right\rceil = ${nmin}`) + '</p>';
      wk += '<p>String of ' + v.ns + ': ' + M(R`V_{oc} = ${N(sVoc, 0)}\ \mathrm{V},\ V_{mp} = ${N(sVmpH, 0)}\text{ to }${N(sVmpC, 0)}\ \mathrm{V}`) + '</p>';
      var ck = [];
      ck.push(sVoc > v.Vmax ? ['fa', 'Cold-morning Voc exceeds the inverter limit. The input stage can fail and the warranty is void.'] : ['ok', 'Voc at the coldest dawn stays under the inverter limit.']);
      ck.push(sVmpH < v.mlo ? ['fa', 'On hot afternoons the voltage falls below the MPPT window. The inverter loses yield or drops out.'] : ['ok', 'Hot-afternoon Vmp stays inside the MPPT window.']);
      ck.push(sVmpC > v.mhi ? ['wa', 'Cold Vmp is above the MPPT upper end: the inverter clips voltage in the morning.'] : ['ok', 'Cold Vmp is inside the MPPT window.']);
      q(p, '.work').innerHTML = wk + chk(ck);
    });
  };

  SIMS.vdrop = function (p) {
    var CS = [1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95, 120];
    frame(p, sel('sys', 'Circuit', [['str', 'PV string to inverter (DC)'], ['bat', 'Battery to inverter (DC)'], ['ac', 'Inverter to board, single-phase 230 V']], 'str') +
      sl('V', 'Circuit voltage', 12, 1000, 1, 700, 'V') + sl('I', 'Design current', 1, 200, 1, 14, 'A') + sl('L', 'One-way cable length', 1, 150, 1, 40, 'm') + sel('A', 'Copper cable size', CS.map(function (c) { return [c, c + ' mm²']; }), 4),
      '<canvas class="c0" style="height:230px"></canvas>');
    bind(p, function (v) {
      var rho = 0.0225, lim = v.sys === 'str' ? 1 : v.sys === 'bat' ? 1 : 3;
      var dV = 2 * v.L * v.I * rho / v.A, pc = 100 * dV / v.V, loss = v.I * v.I * 2 * v.L * rho / v.A;
      var need = 2 * v.L * v.I * rho / (lim / 100 * v.V), rec = CS.filter(function (c) { return c >= need; })[0] || '>120';
      var pts = CS.map(function (c) { return [c, 100 * 2 * v.L * v.I * rho / c / v.V]; });
      plot(q(p, '.c0'), [{ pts: pts, col: '#1f5fbf' }, { pts: [[1.5, lim], [120, lim]], col: '#c0392b', dash: [6, 4], w: 1.3 }], { xmin: 0, xmax: 120, ymin: 0, ymax: Math.max(lim * 2.5, Math.min(pts[0][1], lim * 6)), yl: 'Voltage drop (%)', xl: 'cable size (mm²)', marks: [{ x: v.A, y: pc, t: T(pc, 2) + ' %', col: pc > lim ? '#c0392b' : '#1e7d45' }] });
      var wk = '<p>' + M(R`\Delta V = \dfrac{2 L I \rho}{A} = \dfrac{2\times ${v.L}\times ${N(v.I, 0)}\times 0.0225}{${v.A}} = ${N(dV, 2)}\ \mathrm{V}`) + '</p>';
      wk += '<p>' + M(R`\Delta V\% = \dfrac{${N(dV, 2)}}{${N(v.V, 0)}}\times 100 = ${N(pc, 2)}\ \%`) + '</p>';
      wk += '<p>' + M(R`P_{loss} = I^2 R = ${N(v.I, 0)}^2\times\dfrac{2\times ${v.L}\times 0.0225}{${v.A}} = ${N(loss, 1)}\ \mathrm{W}`) + '</p>';
      wk += '<p>' + M(R`A_{min} = \dfrac{2 L I\rho}{${lim}\%\times V} = ${N(need, 2)}\ \mathrm{mm^2}`) + ', so use ' + rec + ' mm².</p>';
      wk += '<p class="mut">' + M(R`\rho = 0.0225\ \Omega\ \mathrm{mm^2/m}`) + ' is copper at about 70 °C. Also check current rating (derated for heat and grouping).</p>';
      var ck = [pc > lim ? ['fa', 'Drop is above the ' + lim + ' % design limit. Energy is lost as heat every sunny hour for 25 years.'] : ['ok', 'Drop is within the ' + lim + ' % design limit.']];
      if (v.sys === 'bat' && v.I > 100 && v.A < 35) ck.push(['fa', 'Battery cable is far too thin for this current. It will overheat at the lugs.']);
      q(p, '.work').innerHTML = wk + chk(ck);
    });
  };

  /* =====================================================================
     OHSE
     ===================================================================== */
  SIMS.risk = function (p) {
    frame(p, sel('L', 'Likelihood', [[1, '1 Rare'], [2, '2 Unlikely'], [3, '3 Possible'], [4, '4 Likely'], [5, '5 Almost certain']], 4) +
      sel('S', 'Severity', [[1, '1 Minor, first aid'], [2, '2 Lost-time injury'], [3, '3 Serious, hospital'], [4, '4 Permanent disability'], [5, '5 Fatality']], 4) +
      sel('C', 'Control added', [['none', 'None yet'], ['elim', 'Elimination'], ['sub', 'Substitution'], ['eng', 'Engineering control'], ['adm', 'Administrative control'], ['ppe', 'PPE only']], 'none'),
      '<canvas class="c0" style="height:330px"></canvas>');
    function band(s) { return s === 0 ? ['Removed', '#1e7d45', 'Hazard removed'] : s <= 4 ? ['Low', '#1e7d45', 'Accept and monitor'] : s <= 9 ? ['Medium', '#b26a00', 'Reduce: act within an agreed time'] : s <= 16 ? ['High', '#d35400', 'Do not start until reduced'] : ['Very high', '#c0392b', 'Stop work now']; }
    bind(p, function (v) {
      var L = v.L, S = v.S, rl = L, rs = S, why = '';
      if (v.C === 'elim') { rl = 0; rs = 0; why = 'The hazard is no longer there.'; }
      else if (v.C === 'sub') { rs = Math.max(1, S - 2); why = 'A less dangerous method or material lowers severity.'; }
      else if (v.C === 'eng') { rl = Math.max(1, L - 2); why = 'Guards, barriers and isolation make contact less likely.'; }
      else if (v.C === 'adm') { rl = Math.max(1, L - 1); why = 'Procedures and training help, but depend on people.'; }
      else if (v.C === 'ppe') { rs = Math.max(1, S - 1); why = 'PPE only softens the outcome, and only if worn correctly.'; }
      var s0 = L * S, s1 = rl * rs, b0 = band(s0), b1 = band(s1);
      var g = cv(q(p, '.c0')), c = g.x, W = g.w, Hh = g.h, cs = Math.min((Hh - 60) / 5, (W - 200) / 5), ox = 90, oy = 20;
      for (var i = 1; i <= 5; i++) for (var j = 1; j <= 5; j++) {
        var sc = i * j, bb = band(sc);
        c.fillStyle = bb[1]; c.globalAlpha = 0.22; c.fillRect(ox + (j - 1) * cs, oy + (5 - i) * cs, cs - 2, cs - 2); c.globalAlpha = 1;
        c.fillStyle = '#1b1f24'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(sc, ox + (j - 0.5) * cs, oy + (5.5 - i) * cs);
      }
      function ring(l, s, col, lab) { if (!l) return; c.strokeStyle = col; c.lineWidth = 3; c.strokeRect(ox + (s - 1) * cs + 2, oy + (5 - l) * cs + 2, cs - 6, cs - 6); c.fillStyle = col; c.textAlign = 'left'; c.fillText(lab, ox + s * cs - cs + 6, oy + (5 - l) * cs + 12); }
      ring(L, S, '#1b1f24', 'now'); if (v.C !== 'none') ring(rl, rs, '#1f5fbf', 'after');
      c.fillStyle = '#5a6270'; c.textAlign = 'center'; c.textBaseline = 'top'; c.fillText('Severity', ox + 2.5 * cs, oy + 5 * cs + 6);
      c.save(); c.translate(ox - 30, oy + 2.5 * cs); c.rotate(-Math.PI / 2); c.fillText('Likelihood', 0, 0); c.restore();
      var wk = '<p>' + M(R`R = L\times S = ${L}\times ${S} = ${s0}`) + ': <b style="color:' + b0[1] + '">' + b0[0] + '</b>. ' + b0[2] + '.</p>';
      if (v.C !== 'none') wk += '<p>After the control: ' + M(R`R' = ${rl}\times ${rs} = ${s1}`) + ': <b style="color:' + b1[1] + '">' + b1[0] + '</b>. ' + why + '</p>';
      wk += '<p class="mut">The reductions used here are typical teaching values. On site the team judges them for the actual task.</p>';
      q(p, '.work').innerHTML = wk;
    });
  };

  var FM = { 0.2: [1.0, 0.95, 0.85], 0.5: [0.97, 0.92, 0.81], 1: [0.94, 0.88, 0.75], 2: [0.91, 0.84, 0.65], 3: [0.88, 0.79, 0.55], 4: [0.84, 0.72, 0.45], 5: [0.80, 0.60, 0.35], 6: [0.75, 0.50, 0.27] };
  SIMS.lift = function (p) {
    frame(p, sl('load', 'Load lifted', 2, 40, 1, 20, 'kg') + sl('H', 'Hands from ankles (horizontal), H', 25, 63, 1, 40, 'cm') + sl('V', 'Hand height at start, V', 0, 175, 5, 30, 'cm') +
      sl('D', 'Vertical travel, D', 25, 175, 5, 80, 'cm') + sl('A', 'Twist of the trunk, A', 0, 135, 5, 30, '°') +
      sel('F', 'Lifts per minute', [[0.2, '1 every 5 min or less'], [0.5, '0.5'], [1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5'], [6, '6']], 1) + sel('dur', 'Work duration', [[0, '1 hour or less'], [1, '1 to 2 hours'], [2, '2 to 8 hours']], 2) +
      sel('cp', 'Hand-hold (coupling)', [['g', 'Good: handles'], ['f', 'Fair'], ['p', 'Poor: no grip, bulky']], 'f'),
      '<canvas class="c0" style="height:250px"></canvas>');
    bind(p, function (v) {
      var HM = 25 / v.H, VM = 1 - 0.003 * Math.abs(v.V - 75), DM = 0.82 + 4.5 / v.D, AM = 1 - 0.0032 * v.A, Fm = FM[v.F][v.dur];
      var CM = v.cp === 'g' ? 1 : v.cp === 'p' ? 0.9 : (v.V < 75 ? 0.95 : 1);
      var RWL = 23 * HM * VM * DM * AM * Fm * CM, LI = v.load / RWL;
      var fac = [['HM', HM], ['VM', VM], ['DM', DM], ['AM', AM], ['FM', Fm], ['CM', CM]];
      var g = cv(q(p, '.c0')), c = g.x, W = g.w, Hh = g.h, bw = (W - 80) / 6;
      fac.forEach(function (f, i) { var hh = (Hh - 70) * f[1]; c.fillStyle = f[1] < 0.7 ? '#c0392b' : f[1] < 0.9 ? '#b26a00' : '#1e7d45'; c.fillRect(40 + i * bw + 8, Hh - 30 - hh, bw - 16, hh); c.fillStyle = '#1b1f24'; c.textAlign = 'center'; c.fillText(f[0], 40 + i * bw + bw / 2, Hh - 14); c.fillText(f[1].toFixed(2), 40 + i * bw + bw / 2, Hh - 36 - hh); });
      c.textAlign = 'left'; c.fillStyle = '#5a6270'; c.fillText('Each multiplier is 1.00 for an ideal lift. Red bars show what to fix first.', 10, 14);
      var wk = '<p>' + M(R`RWL = 23\times HM\times VM\times DM\times AM\times FM\times CM`) + '</p>';
      wk += '<p>' + M(R`= 23\times ${N(HM)}\times ${N(VM)}\times ${N(DM)}\times ${N(AM)}\times ${N(Fm)}\times ${N(CM)} = ${N(RWL, 1)}\ \mathrm{kg}`) + '</p>';
      wk += '<p>' + M(R`LI = \dfrac{\text{load}}{RWL} = \dfrac{${v.load}}{${N(RWL, 1)}} = ${N(LI, 2)}`) + '</p>';
      var ck = [LI <= 1 ? ['ok', 'Lifting index at or below 1: acceptable for nearly all healthy workers.'] : LI <= 3 ? ['wa', 'Lifting index above 1: risk of back injury rises. Redesign the task.'] : ['fa', 'Lifting index above 3: most workers are at high risk. Use a mechanical aid or two people.']];
      q(p, '.work').innerHTML = wk + chk(ck);
    });
  };

  SIMS.noise = function (p) {
    frame(p, sl('L1', 'Task 1 level', 70, 115, 1, 98, 'dB(A)') + sl('t1', 'Task 1 time', 0, 8, 0.25, 2, 'h') + sl('L2', 'Task 2 level', 70, 115, 1, 88, 'dB(A)') + sl('t2', 'Task 2 time', 0, 8, 0.25, 4, 'h') +
      sl('L3', 'Rest of shift level', 60, 90, 1, 75, 'dB(A)') + sl('t3', 'Rest of shift time', 0, 8, 0.25, 2, 'h') + sl('snr', 'Hearing protector SNR', 0, 35, 1, 0, 'dB'),
      '<canvas class="c0" style="height:250px"></canvas>');
    bind(p, function (v) {
      var prot = v.snr > 0 ? Math.max(0, v.snr - 4) : 0;
      var tasks = [[v.L1, v.t1], [v.L2, v.t2], [v.L3, v.t3]];
      var sum = 0, sumP = 0; tasks.forEach(function (t) { sum += t[1] / 8 * Math.pow(10, t[0] / 10); sumP += t[1] / 8 * Math.pow(10, (t[0] - prot) / 10); });
      var Lex = sum > 0 ? 10 * Math.log10(sum) : 0, LexP = sumP > 0 ? 10 * Math.log10(sumP) : 0, dose = 100 * Math.pow(10, (Lex - 85) / 10), doseP = 100 * Math.pow(10, (LexP - 85) / 10);
      var g = cv(q(p, '.c0')), c = g.x, W = g.w, Hh = g.h;
      var bars = [['Task 1', v.L1], ['Task 2', v.L2], ['Rest', v.L3], ['L_EX,8h', Lex]].concat(v.snr ? [['At the ear', LexP]] : []);
      var bw = (W - 60) / bars.length, y = function (L) { return Hh - 30 - (Hh - 60) * (L - 60) / 60; };
      bars.forEach(function (b, i) { c.fillStyle = b[1] > 85 ? '#c0392b' : b[1] > 80 ? '#b26a00' : '#1e7d45'; c.fillRect(40 + i * bw + 10, y(b[1]), bw - 20, Hh - 30 - y(b[1])); c.fillStyle = '#1b1f24'; c.textAlign = 'center'; c.fillText(b[0], 40 + i * bw + bw / 2, Hh - 14); c.fillText(T(b[1], 1) + ' dB', 40 + i * bw + bw / 2, y(b[1]) - 6); });
      c.strokeStyle = '#c0392b'; c.setLineDash([6, 4]); c.beginPath(); c.moveTo(30, y(85)); c.lineTo(W - 10, y(85)); c.stroke(); c.setLineDash([]); c.fillStyle = '#c0392b'; c.textAlign = 'left'; c.fillText('85 dB(A)', 32, y(85) - 4);
      var wk = '<p>' + M(R`L_{EX,8h} = 10\log_{10}\left[\sum \dfrac{t_i}{8}\,10^{L_i/10}\right] = ${N(Lex, 1)}\ \mathrm{dB(A)}`) + '</p>';
      wk += '<p>Daily dose ' + M(R`D = 100\times 10^{(L_{EX,8h}-85)/10} = ${N(dose, 0)}\ \%`) + '</p>';
      if (v.snr) wk += '<p>Protector: ' + M(R`SNR - 4 = ${prot}\ \mathrm{dB}`) + ' real-world allowance, so ' + M(R`L' = ${N(LexP, 1)}\ \mathrm{dB(A)}`) + ', dose ' + M(R`${N(doseP, 0)}\ \%`) + '</p>';
      var ear = v.snr ? LexP : Lex;
      var ck = [Lex > 85 ? ['fa', 'Exposure above 85 dB(A): hearing protection zone, noise controls and hearing checks needed.'] : Lex > 80 ? ['wa', 'Between 80 and 85 dB(A): inform workers and offer protectors.'] : ['ok', 'Below 80 dB(A).']];
      if (v.snr) ck.push(ear < 70 ? ['wa', 'Over-protected: below 70 dB(A) workers cannot hear alarms and warnings.'] : ear <= 80 ? ['ok', 'Protected level at the ear is in the target 70 to 80 dB(A) band.'] : ['fa', 'Protector is not enough. Choose a higher SNR or cut exposure time.']);
      q(p, '.work').innerHTML = wk + chk(ck);
    });
  };

  // body impedance, hand to hand, large dry contact, 50 % of people: approximate values after IEC 60479-1
  var ZT = [[25, 3250], [50, 2500], [75, 2000], [100, 1725], [125, 1550], [150, 1400], [175, 1325], [200, 1275], [225, 1225], [400, 950], [500, 850], [700, 775], [1000, 775]];
  function zbody(U) { for (var i = 1; i < ZT.length; i++) if (U <= ZT[i][0]) { var a = ZT[i - 1], b = ZT[i]; return a[1] + (b[1] - a[1]) * (U - a[0]) / (b[0] - a[0]); } return 775; }
  SIMS.shock = function (p) {
    frame(p, sl('U', 'Touch voltage', 25, 1000, 5, 230, 'V') + sel('path', 'Current path', [['hh', 'Hand to hand'], ['hf', 'Hand to both feet']], 'hf') +
      sel('sk', 'Skin', [['d', 'Dry'], ['w', 'Wet with water'], ['s', 'Wet with sweat or salt water']], 'd') + sl('t', 'Time the current flows', 10, 2000, 10, 300, 'ms') + sel('rcd', 'Protection', [['none', 'No RCD'], ['rcd', '30 mA RCD in circuit']], 'none'),
      '<canvas class="c0" style="height:280px"></canvas>');
    bind(p, function (v) {
      var Z = zbody(v.U) * (v.sk === 'w' ? 0.8 : v.sk === 's' ? 0.55 : 1) * (v.path === 'hf' ? 0.75 : 1);
      var I = v.U / Z * 1000, t = v.t;
      if (v.rcd === 'rcd' && I >= 30) t = Math.min(t, I >= 150 ? 40 : 300);
      // simplified zone boundaries (mA) as a function of time (ms)
      var b = function (tt) { return 10 + 490 * Math.pow(10 / tt, 0.62) ; }; // c1 approximation
      var b2 = function (tt) { return 40 + 460 * Math.pow(10 / tt, 0.7); };
      var zone = I < 0.5 ? ['AC-1', 'Perception at most. Usually no reaction.', '#1e7d45'] : I < 10 ? ['AC-2', 'Perception and involuntary muscle reactions, usually no harmful effect.', '#1e7d45']
        : I < b(t) ? ['AC-3', 'Strong muscle contraction, difficulty breathing, may not be able to let go. Usually no organ damage.', '#b26a00'] : I < b2(t) ? ['AC-4', 'Risk of ventricular fibrillation rises with time; burns at the contact points.', '#c0392b'] : ['AC-4 (high)', 'Ventricular fibrillation is likely. Cardiac arrest, deep burns.', '#c0392b'];
      var g = cv(q(p, '.c0')), c = g.x, W = g.w, Hh = g.h, L = 50, B = 30;
      var X = function (ms) { return L + (W - L - 10) * Math.log10(ms / 10) / Math.log10(10000 / 10); };
      var Y = function (mA) { return Hh - B - (Hh - B - 10) * Math.log10(mA / 0.1) / Math.log10(10000 / 0.1); };
      [[0.5, '#1e7d45'], [10, '#1e7d45']].forEach(function (z) { c.strokeStyle = z[1]; c.beginPath(); c.moveTo(X(10), Y(z[0])); c.lineTo(X(10000), Y(z[0])); c.stroke(); });
      c.strokeStyle = '#b26a00'; c.beginPath(); for (var k = 0; k <= 60; k++) { var tt = 10 * Math.pow(1000, k / 60); if (k) c.lineTo(X(tt), Y(b(tt))); else c.moveTo(X(tt), Y(b(tt))); } c.stroke();
      c.strokeStyle = '#c0392b'; c.beginPath(); for (k = 0; k <= 60; k++) { tt = 10 * Math.pow(1000, k / 60); if (k) c.lineTo(X(tt), Y(b2(tt))); else c.moveTo(X(tt), Y(b2(tt))); } c.stroke();
      c.fillStyle = '#5a6270'; c.textAlign = 'right'; c.textBaseline = 'middle';
      [0.1, 1, 10, 100, 1000, 10000].forEach(function (m) { c.fillText(m + ' mA', L - 4, Y(m)); });
      c.textAlign = 'center'; c.textBaseline = 'top'; [10, 100, 1000, 10000].forEach(function (ms) { c.fillText(ms + ' ms', X(ms), Hh - B + 4); });
      c.textAlign = 'left'; c.fillStyle = '#1e7d45'; c.fillText('AC-1, AC-2', X(15), Y(2)); c.fillStyle = '#b26a00'; c.fillText('AC-3', X(1500), Y(15)); c.fillStyle = '#c0392b'; c.fillText('AC-4', X(1500), Y(400));
      c.fillStyle = zone[2]; c.beginPath(); c.arc(X(Math.max(10, Math.min(10000, t))), Y(Math.max(0.1, Math.min(10000, I))), 6, 0, 7); c.fill();
      var wk = '<p>Body impedance: ' + M(R`Z = ${N(Z, 0)}\ \Omega`) + '</p>';
      wk += '<p>' + M(R`I = \dfrac{U}{Z} = \dfrac{${v.U}}{${N(Z, 0)}} = ${N(I, 0)}\ \mathrm{mA}`) + ' for ' + M(R`${N(t, 0)}\ \mathrm{ms}`) + (t < v.t ? ' (the RCD cuts it short)' : '') + '</p>';
      wk += '<p><b style="color:' + zone[2] + '">' + zone[0] + '</b>: ' + zone[1] + '</p>';
      wk += '<p class="mut">Zone lines are simplified from IEC 60479-1 for teaching. Impedance falls as voltage rises and skin breaks down.</p>';
      q(p, '.work').innerHTML = wk;
    });
  };

  SIMS.fire = function (p) {
    var TYPES = [['Water', '#c0392b', 'red'], ['Foam (AFFF)', '#e8d9a8', 'cream'], ['Dry powder (ABC)', '#1f5fbf', 'blue'], ['Carbon dioxide', '#1b1f24', 'black'], ['Wet chemical', '#e1c340', 'yellow'], ['Special powder (class D)', '#1f5fbf', 'blue']];
    var OK = {
      A: [[1, 'Cools burning solids below ignition point.'], [1, 'Smothers and cools.'], [1, 'Knocks down flame; may not stop deep smouldering.'], [0, 'Gas drifts away; the solid can reignite.'], [1, 'Works on class A as well.'], [0, 'Not designed for ordinary solids.']],
      B: [[0, 'Water spreads burning liquid and can cause a fireball.'], [1, 'Forms a film that seals the liquid surface.'], [1, 'Stops the chemical chain reaction.'], [1, 'Displaces oxygen; good indoors on small spills.'], [0, 'Not rated for fuels.'], [0, 'Not designed for liquids.']],
      C: [[0, 'Cannot put out a gas flame. Isolate the gas supply first.'], [0, 'Not for gas fires.'], [1, 'Can knock down a gas flame, but only once the supply can be shut off.'], [0, 'Not effective outdoors on gas jets.'], [0, 'Not for gas.'], [0, 'Not for gas.']],
      D: [[0, 'Water reacts violently with burning metal.'], [0, 'Contains water: dangerous.'], [0, 'Ordinary powder does not smother metal fires.'], [0, 'CO2 reacts with some burning metals.'], [0, 'Contains water: dangerous.'], [1, 'Forms a crust that excludes air from the metal.']],
      E: [[0, 'Water conducts: electric shock risk.'], [0, 'Water-based: shock risk.'], [1, 'Non-conductive. Leaves residue that damages electronics.'], [1, 'Non-conductive and leaves no residue. First choice for switchboards and inverters.'], [0, 'Water-based: shock risk.'], [0, 'Not designed for live equipment.']],
      F: [[0, 'Water on burning oil causes a violent eruption.'], [0, 'Not rated for deep-fat fires.'], [0, 'Can knock down flame but the oil reignites.'], [0, 'Oil reignites when the gas clears.'], [1, 'Turns the oil surface to soap and cools it.'], [0, 'Not designed for cooking oil.']]
    };
    frame(p, sel('cl', 'What is burning?', [['A', 'Class A: wood, paper, cloth, plastics'], ['B', 'Class B: petrol, diesel, paint, solvents'], ['C', 'Class C: LPG, acetylene, natural gas'], ['D', 'Class D: magnesium, aluminium swarf'], ['E', 'Live electrical equipment'], ['F', 'Class F: cooking oil and fat']], 'E'),
      '<canvas class="c0" style="height:260px"></canvas>');
    bind(p, function (v) {
      var o = OK[v.cl];
      var g = cv(q(p, '.c0')), c = g.x, W = g.w, Hh = g.h, bw = (W - 20) / 6;
      TYPES.forEach(function (t, i) {
        var x0 = 10 + i * bw + bw / 2 - 18, y0 = 50;
        c.globalAlpha = o[i][0] ? 1 : 0.28;
        c.fillStyle = '#c0392b'; c.fillRect(x0, y0, 36, 110); c.fillStyle = t[1]; c.fillRect(x0, y0 + 20, 36, 18);
        c.fillStyle = '#1b1f24'; c.fillRect(x0 + 12, y0 - 12, 12, 12);
        c.globalAlpha = 1; c.fillStyle = o[i][0] ? '#1e7d45' : '#c0392b'; c.textAlign = 'center'; c.font = '20px Roboto, Arial'; c.fillText(o[i][0] ? '✓' : '✗', x0 + 18, y0 + 136);
        c.font = '11px Roboto, Arial'; c.fillStyle = '#1b1f24';
        var words = t[0].split(' '), line = '', ly = y0 + 160;
        words.forEach(function (w) { var tryL = line ? line + ' ' + w : w; if (line && c.measureText(tryL).width > bw - 8) { c.fillText(line, x0 + 18, ly); ly += 14; line = w; } else line = tryL; });
        if (line) c.fillText(line, x0 + 18, ly);
      });
      c.textAlign = 'left'; c.fillStyle = '#5a6270'; c.font = '12px Roboto, Arial'; c.fillText('Red body with a coloured band (BS EN 3 colour code). Faded = do not use.', 10, 16);
      q(p, '.work').innerHTML = chk(o.map(function (r, i) { return [r[0] ? 'ok' : 'fa', '<b>' + TYPES[i][0] + '</b>: ' + r[1]]; }));
    });
  };
})();
