/* Procedural 3D models (three.js r147) with a part viewer, close-up callouts and real-part photos. */
(function () {
  'use strict';
  var BASE = (document.currentScript && document.currentScript.src || '').replace(/models3d\.js.*$/, '');
  var Models3D = window.Models3D = {};
  var viewers = [], loading = null;

  function loadScript(src) { return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
  function loadThree() {
    if (window.THREE && THREE.OrbitControls) return Promise.resolve();
    if (!loading) loading = loadScript(BASE + 'vendor/three.min.js').then(function () { return loadScript(BASE + 'vendor/OrbitControls.js'); });
    return loading;
  }
  function webgl() { try { var c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; } }

  /* ---------------- photos from Wikimedia Commons ---------------- */
  var photoCache = {};
  function photo(file) {
    if (!file) return Promise.resolve(null);
    if (photoCache[file]) return photoCache[file];
    var u = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=640&titles=' + encodeURIComponent(file);
    photoCache[file] = fetch(u).then(function (r) { return r.json(); }).then(function (j) {
      var pg = j.query && j.query.pages && j.query.pages[Object.keys(j.query.pages)[0]];
      var ii = pg && pg.imageinfo && pg.imageinfo[0]; if (!ii) return null;
      var md = ii.extmetadata || {}, strip = function (s) { return (s || '').replace(/<[^>]+>/g, '').trim(); };
      return { url: ii.thumburl || ii.url, page: ii.descriptionurl, author: strip(md.Artist && md.Artist.value) || 'unknown author', lic: strip(md.LicenseShortName && md.LicenseShortName.value) || '' };
    }).catch(function () { return null; });
    return photoCache[file];
  }

  /* ---------------- textures ---------------- */
  function canvasTex(w, h, draw, srgb) {
    var c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    var t = new THREE.CanvasTexture(c); if (srgb !== false) t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t;
  }
  function noise(ctx, w, h, a, b, n) { for (var i = 0; i < n; i++) { var g = a + Math.random() * (b - a) | 0; ctx.fillStyle = 'rgb(' + g + ',' + g + ',' + g + ')'; ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2); } }
  var TX = {};
  function cellTex() {
    if (TX.cell) return TX.cell;
    TX.cell = canvasTex(512, 1024, function (c, w, h) {
      c.fillStyle = '#e9ecf0'; c.fillRect(0, 0, w, h);
      var cols = 6, rows = 24, gx = 3, cw = (w - gx * (cols + 1)) / cols, ch = (h - 14 - gx * (rows + 1)) / rows;
      for (var i = 0; i < cols; i++) for (var j = 0; j < rows; j++) {
        var x = gx + i * (cw + gx), y = gx + j * (ch + gx) + (j >= 12 ? 14 : 0), k = 3;
        var g = c.createLinearGradient(x, y, x + cw, y + ch); g.addColorStop(0, '#0c1530'); g.addColorStop(1, '#16204a');
        c.fillStyle = g; c.beginPath(); c.moveTo(x + k, y); c.lineTo(x + cw - k, y); c.lineTo(x + cw, y + k); c.lineTo(x + cw, y + ch - k); c.lineTo(x + cw - k, y + ch); c.lineTo(x + k, y + ch); c.lineTo(x, y + ch - k); c.lineTo(x, y + k); c.closePath(); c.fill();
        c.strokeStyle = 'rgba(160,170,190,.35)'; c.lineWidth = 0.6;
        for (var b = 1; b <= 9; b++) { var xb = x + cw * b / 10; c.beginPath(); c.moveTo(xb, y + 1); c.lineTo(xb, y + ch - 1); c.stroke(); }
        c.strokeStyle = 'rgba(120,130,160,.12)'; for (var f = 1; f < 10; f++) { var yf = y + ch * f / 10; c.beginPath(); c.moveTo(x + 1, yf); c.lineTo(x + cw - 1, yf); c.stroke(); }
      }
      c.fillStyle = '#c9ccd2'; c.fillRect(0, h / 2 - 4, w, 8);
    });
    return TX.cell;
  }
  function roughTex(base, spread, n, streak) {
    return canvasTex(256, 256, function (c, w, h) {
      c.fillStyle = 'rgb(' + base + ',' + base + ',' + base + ')'; c.fillRect(0, 0, w, h);
      if (streak) { for (var i = 0; i < 400; i++) { var g = base - spread + Math.random() * spread * 2 | 0; c.strokeStyle = 'rgb(' + g + ',' + g + ',' + g + ')'; c.beginPath(); var y = Math.random() * h; c.moveTo(0, y); c.lineTo(w, y + Math.random() * 2); c.stroke(); } }
      noise(c, w, h, base - spread, base + spread, n);
    }, false);
  }
  function spangleTex() {
    if (TX.sp) return TX.sp;
    TX.sp = canvasTex(256, 256, function (c, w, h) {
      c.fillStyle = '#9aa0a6'; c.fillRect(0, 0, w, h);
      for (var i = 0; i < 60; i++) { var g = 140 + Math.random() * 60 | 0; c.fillStyle = 'rgba(' + g + ',' + g + ',' + (g + 4) + ',.55)'; c.beginPath(); var x = Math.random() * w, y = Math.random() * h, r = 10 + Math.random() * 22; for (var k = 0; k < 7; k++) { var a = k / 7 * 6.283, rr = r * (0.7 + Math.random() * 0.5); c.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a)); } c.fill(); }
      noise(c, w, h, 130, 190, 1500);
    });
    TX.sp.wrapS = TX.sp.wrapT = THREE.RepeatWrapping; return TX.sp;
  }
  function timberTex() {
    if (TX.tim) return TX.tim;
    TX.tim = canvasTex(512, 128, function (c, w, h) {
      c.fillStyle = '#b98a55'; c.fillRect(0, 0, w, h);
      for (var i = 0; i < 70; i++) { var y = Math.random() * h, a = 0.08 + Math.random() * 0.18; c.strokeStyle = 'rgba(110,70,35,' + a + ')'; c.lineWidth = 0.6 + Math.random() * 1.6; c.beginPath(); c.moveTo(0, y); for (var x = 0; x <= w; x += 16) c.lineTo(x, y + Math.sin(x / 40 + i) * 2.5); c.stroke(); }
      for (var k = 0; k < 2; k++) { var kx = Math.random() * w, ky = Math.random() * h; var g = c.createRadialGradient(kx, ky, 1, kx, ky, 9); g.addColorStop(0, 'rgba(90,50,20,.8)'); g.addColorStop(1, 'rgba(90,50,20,0)'); c.fillStyle = g; c.fillRect(kx - 10, ky - 10, 20, 20); }
    });
    TX.tim.wrapS = TX.tim.wrapT = THREE.RepeatWrapping; return TX.tim;
  }
  function blockTex() {
    if (TX.blk) return TX.blk;
    TX.blk = canvasTex(256, 256, function (c, w, h) {
      c.fillStyle = '#b9b4aa'; c.fillRect(0, 0, w, h); noise(c, w, h, 150, 200, 4000);
      c.fillStyle = '#d8d3c8'; for (var r = 0; r < 4; r++) { c.fillRect(0, r * 64, w, 5); var off = r % 2 ? 64 : 0; for (var x = off; x < w + 128; x += 128) c.fillRect(x, r * 64, 5, 64); }
    });
    TX.blk.wrapS = TX.blk.wrapT = THREE.RepeatWrapping; return TX.blk;
  }
  function concreteTex() {
    if (TX.con) return TX.con;
    TX.con = canvasTex(256, 256, function (c, w, h) { c.fillStyle = '#a9a7a2'; c.fillRect(0, 0, w, h); noise(c, w, h, 130, 195, 6000); });
    return TX.con;
  }
  function labelTex() {
    if (TX.lab) return TX.lab;
    TX.lab = canvasTex(512, 512, function (c, w, h) {
      c.fillStyle = '#f4f1e8'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#1f5fbf'; c.fillRect(0, 0, w, 90);
      c.fillStyle = '#fff'; c.font = 'bold 44px Arial'; c.textAlign = 'center'; c.fillText('DRY POWDER', w / 2, 60);
      c.fillStyle = '#1b1f24'; c.font = 'bold 30px Arial'; c.fillText('ABC  9 kg', w / 2, 132);
      var boxes = [['A', '#1e7d45'], ['B', '#c0392b'], ['C', '#1f5fbf']];
      boxes.forEach(function (b, i) { c.fillStyle = b[1]; c.fillRect(70 + i * 130, 160, 110, 80); c.fillStyle = '#fff'; c.font = 'bold 56px Arial'; c.fillText(b[0], 125 + i * 130, 222); });
      c.fillStyle = '#1b1f24'; c.font = '24px Arial'; c.textAlign = 'left';
      ['1. Pull the pin', '2. Aim at the base of the fire', '3. Squeeze the lever', '4. Sweep side to side'].forEach(function (t, i) { c.fillText(t, 50, 290 + i * 36); });
      c.font = '18px Arial'; c.fillText('Stored pressure 15 bar   Range 5 m   Discharge 15 s', 40, 455);
      c.fillText('Service every 12 months', 40, 482);
    });
    return TX.lab;
  }
  function gaugeTex() {
    if (TX.gau) return TX.gau;
    TX.gau = canvasTex(256, 256, function (c, w, h) {
      c.fillStyle = '#fbfbf8'; c.beginPath(); c.arc(128, 128, 126, 0, 7); c.fill();
      function arc(a0, a1, col) { c.strokeStyle = col; c.lineWidth = 26; c.beginPath(); c.arc(128, 128, 92, a0, a1); c.stroke(); }
      arc(Math.PI * 0.8, Math.PI * 1.25, '#c0392b'); arc(Math.PI * 1.25, Math.PI * 1.75, '#1e7d45'); arc(Math.PI * 1.75, Math.PI * 2.2, '#c0392b');
      c.fillStyle = '#1b1f24'; c.font = 'bold 26px Arial'; c.textAlign = 'center'; c.fillText('bar', 128, 190);
      c.strokeStyle = '#1b1f24'; c.lineWidth = 6; c.beginPath(); c.moveTo(128, 128); c.lineTo(128 + 80 * Math.cos(Math.PI * 1.5), 128 + 80 * Math.sin(Math.PI * 1.5)); c.stroke();
      c.beginPath(); c.arc(128, 128, 10, 0, 7); c.fill();
    });
    return TX.gau;
  }
  function plateTex(text) {
    return canvasTex(256, 128, function (c, w, h) {
      c.fillStyle = '#e6e8ea'; c.fillRect(0, 0, w, h); c.strokeStyle = '#1b1f24'; c.lineWidth = 4; c.strokeRect(4, 4, w - 8, h - 8);
      c.fillStyle = '#1b1f24'; c.font = 'bold 20px Arial'; c.textAlign = 'center';
      text.split('|').forEach(function (t, i) { c.fillText(t, w / 2, 34 + i * 26); });
    });
  }
  function warnTex() {
    if (TX.wn) return TX.wn;
    TX.wn = canvasTex(256, 256, function (c, w, h) {
      c.fillStyle = '#f2c500'; c.beginPath(); c.moveTo(128, 14); c.lineTo(244, 230); c.lineTo(12, 230); c.closePath(); c.fill();
      c.strokeStyle = '#1b1f24'; c.lineWidth = 12; c.stroke();
      c.fillStyle = '#1b1f24'; c.beginPath(); c.moveTo(142, 70); c.lineTo(100, 150); c.lineTo(130, 150); c.lineTo(110, 210); c.lineTo(160, 125); c.lineTo(128, 125); c.closePath(); c.fill();
    });
    return TX.wn;
  }

  /* ---------------- materials and geometry helpers ---------------- */
  function std(o) { return new THREE.MeshStandardMaterial(o); }
  function phys(o) { return new THREE.MeshPhysicalMaterial(o); }
  var MAT = {};
  function mats() {
    if (MAT.ok) return MAT;
    MAT.alu = std({ color: 0xc8ccd0, metalness: 1, roughness: 0.35, roughnessMap: roughTex(120, 40, 800, true) });
    MAT.galv = std({ color: 0xb8bcc0, metalness: 1, roughness: 0.45, map: spangleTex() });
    MAT.steel = std({ color: 0x9da3a8, metalness: 1, roughness: 0.3, roughnessMap: roughTex(90, 30, 600, true) });
    MAT.dark = std({ color: 0x1d1f22, roughness: 0.55, metalness: 0 });
    MAT.black = std({ color: 0x111214, roughness: 0.45 });
    MAT.glass = phys({ color: 0xffffff, transparent: true, opacity: 0.06, roughness: 0.05, metalness: 0, depthWrite: false, clearcoat: 1 });
    MAT.concrete = std({ color: 0xffffff, map: concreteTex(), roughness: 0.95 });
    MAT.copper = std({ color: 0xd08a52, metalness: 1, roughness: 0.3 });
    MAT.greenyellow = std({ color: 0xffffff, roughness: 0.5, map: canvasTex(64, 64, function (c, w, h) { for (var i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#e8c51a' : '#1e8a3c'; c.fillRect(i * 8, 0, 8, h); } }) });
    MAT.timber = std({ color: 0xffffff, map: timberTex(), roughness: 0.8 });
    MAT.red = phys({ color: 0xb3141b, roughness: 0.32, metalness: 0.1, clearcoat: 0.8, clearcoatRoughness: 0.15 });
    MAT.chrome = std({ color: 0xe2e4e6, metalness: 1, roughness: 0.15 });
    MAT.brass = std({ color: 0xc9a24a, metalness: 1, roughness: 0.3 });
    MAT.plastic = std({ color: 0x2a2b2e, roughness: 0.6, roughnessMap: roughTex(150, 40, 3000) });
    MAT.grey = std({ color: 0xd9dbdd, roughness: 0.55 });
    MAT.block = std({ color: 0xffffff, map: blockTex(), roughness: 0.95 });
    MAT.sheet = std({ color: 0x8f969c, metalness: 0.9, roughness: 0.4 });
    MAT.ok = true; return MAT;
  }
  function box(w, h, d, m) { return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); }
  function rbox(w, h, d, r, m) {
    var s = new THREE.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    var g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * Math.min(r, d / 4), bevelEnabled: true, bevelSize: Math.min(r, d / 4) * 0.6, bevelThickness: Math.min(r, d / 4), bevelSegments: 3, curveSegments: 6 });
    g.translate(0, 0, -(d - 2 * Math.min(r, d / 4)) / 2);
    return new THREE.Mesh(g, m);
  }
  function lathe(pts, m, seg) { return new THREE.Mesh(new THREE.LatheGeometry(pts.map(function (p) { return new THREE.Vector2(p[0], p[1]); }), seg || 40), m); }
  function cyl(r, h, m, seg) { return new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg || 24), m); }
  function profile(pts, len, m) { // extrude a 2D profile (in metres) along +z, centred
    var s = new THREE.Shape(); pts.forEach(function (p, i) { if (i) s.lineTo(p[0], p[1]); else s.moveTo(p[0], p[1]); });
    var g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }); g.translate(0, 0, -len / 2); return new THREE.Mesh(g, m);
  }
  function cSec(h, b, t) { return [[0, 0], [b, 0], [b, t], [t, t], [t, h - t], [b, h - t], [b, h], [0, h]].map(function (p) { return [p[0] - b / 2, p[1] - h / 2]; }); }
  function tube(pts, r, m) { var c = new THREE.CatmullRomCurve3(pts.map(function (p) { return new THREE.Vector3(p[0], p[1], p[2]); })); return new THREE.Mesh(new THREE.TubeGeometry(c, 48, r, 10, false), m); }
  function hexNut(s, h, m) { var g = new THREE.CylinderGeometry(s / Math.sqrt(3), s / Math.sqrt(3), h, 6); return new THREE.Mesh(g, m); }
  function decal(w, h, tex, m2) { var mm = m2 || std({ map: tex, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, transparent: true }); return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mm); }
  function grp() { var g = new THREE.Group(); for (var i = 0; i < arguments.length; i++) g.add(arguments[i]); return g; }
  function at(o, x, y, z) { o.position.set(x, y, z); return o; }

  /* ================= MODEL: ground-mounted PV table ================= */
  function pvTable() {
    var M = mats(), root = new THREE.Group(), parts = [];
    var t = 12 * Math.PI / 180, ML = 2.278, MW = 1.134, MT = 0.035, gap = 0.02, nx = 6;
    var W = nx * MW + (nx - 1) * gap, S = 2 * ML + gap;
    var tilt = new THREE.Group(); tilt.rotation.x = t; tilt.position.set(0, 0.75, 1.9); root.add(tilt);
    function addPart(name, desc, photoF, obj, off, parent) { (parent || tilt).add(obj); parts.push({ name: name, desc: desc, photo: photoF, obj: obj, off: off }); return obj; }
    // modules
    var mods = new THREE.Group(), lamMat = [M.grey, M.grey, std({ map: cellTex(), roughness: 0.25, metalness: 0.1, color: 0xffffff }), M.grey, M.grey, M.grey];
    var jbs = new THREE.Group();
    for (var i = 0; i < nx; i++) for (var r = 0; r < 2; r++) {
      var m = new THREE.Group(), cx = -W / 2 + MW / 2 + i * (MW + gap), cz = -(ML / 2 + r * (ML + gap));
      var lam = new THREE.Mesh(new THREE.BoxGeometry(MW - 0.06, 0.006, ML - 0.06), lamMat); lam.position.y = MT - 0.008; m.add(lam);
      var gl = box(MW - 0.06, 0.004, ML - 0.06, M.glass); gl.position.y = MT - 0.003; m.add(gl);
      var fr = [[MW, 0.03, ML / 2 - 0.015, 0], [MW, 0.03, -ML / 2 + 0.015, 0]];
      fr.forEach(function (f) { var b = box(f[0], MT, 0.03, M.alu); b.position.set(0, MT / 2, f[2]); m.add(b); });
      [MW / 2 - 0.015, -MW / 2 + 0.015].forEach(function (x) { var b = box(0.03, MT, ML - 0.06, M.alu); b.position.set(x, MT / 2, 0); m.add(b); });
      m.position.set(cx, 0.0, cz); mods.add(m);
      var jb = rbox(0.12, 0.016, 0.08, 0.006, M.black); jb.position.set(cx, -0.012, cz + (r ? -0.45 : 0.45) * 0 - (r ? -ML * 0.28 : ML * 0.28) * 0); jb.position.z = cz + (r === 0 ? -ML * 0.42 : ML * 0.42); jbs.add(jb);
    }
    // module label on one rear frame
    addPart('PV modules', '12 mono half-cell modules, 550 Wp each, about 2.28 m by 1.13 m. Glass on the front, cells in EVA, a backsheet and an anodised aluminium frame. Laid two high in portrait (2P), so this table holds 6.6 kWp.', 'File:Monocrystalline silicon solar panel.jpg', mods, [0, 0.55, 0]);
    addPart('Junction boxes and bypass diodes', 'Each module has a junction box on the back. Inside are three bypass diodes that let current flow round a shaded cell string, so one leaf does not switch off the whole module.', 'File:Junction box of solar panel.JPG', jbs, [0, -0.35, 0]);
    // clamps
    var clamps = new THREE.Group(), purZ = [-ML * 0.22, -ML * 0.78, -ML - gap - ML * 0.22, -ML - gap - ML * 0.78];
    purZ.forEach(function (z) {
      for (var i2 = 0; i2 <= nx; i2++) {
        var x = -W / 2 + i2 * (MW + gap) - gap / 2, end = i2 === 0 || i2 === nx;
        var c = box(end ? 0.04 : 0.05, 0.012, 0.05, M.alu); c.position.set(end ? (i2 === 0 ? x + 0.02 : x - 0.02 + gap) : x + gap / 2, MT + 0.006, z); clamps.add(c);
        var bolt = hexNut(0.013, 0.008, M.steel); bolt.position.set(c.position.x, MT + 0.016, z); clamps.add(bolt);
      }
    });
    addPart('End and mid clamps', 'Aluminium clamps grip the module frames onto the purlins at the maker\'s clamping zones (here at about a quarter of the module length). Torque each bolt to the stated value, often 12 to 16 N m: too loose and wind lifts the module, too tight and the frame bends and cells crack.', 'File:Solar park inverter and mounts.jpg', clamps, [0, 0.38, 0]);
    // purlins (C 80x40) along x
    var purl = new THREE.Group();
    purZ.forEach(function (z) { var p = profile(cSec(0.08, 0.04, 0.002), W + 0.2, M.galv); p.rotation.y = Math.PI / 2; p.position.set(0, -0.04, z); purl.add(p); });
    addPart('Purlins', 'Galvanised steel C-sections running across the table. They carry the modules and pass wind and self-weight to the rafters as bending.', 'File:Solar park inverter and mounts.jpg', purl, [0, 0.18, 0]);
    // rafters along z
    var raf = new THREE.Group(), fx = [-W / 2 + 0.9, 0, W / 2 - 0.9];
    fx.forEach(function (x) { var p = profile(cSec(0.1, 0.05, 0.0025), S - 0.3, M.galv); p.position.set(x, -0.13, -S / 2); raf.add(p); });
    addPart('Rafters', 'Inclined C-sections, one per frame, set to the design tilt (12 degrees here, close to the latitude of Uganda plus a little, so rain washes the glass).', 'File:Solar park inverter and mounts.jpg', raf, [0, 0.05, 0]);
    // posts and braces in world space
    function world(x, y, z) { var v = new THREE.Vector3(x, y, z); tilt.updateMatrixWorld(); return v.applyMatrix4(tilt.matrixWorld); }
    root.updateMatrixWorld(true);
    var posts = new THREE.Group(), braces = new THREE.Group(), foots = new THREE.Group();
    fx.forEach(function (x) {
      [-0.55, -S + 0.75].forEach(function (zl, k) {
        var top = world(x, -0.18, zl), h = top.y;
        var p = profile(cSec(0.1, 0.05, 0.003), h + 0.15, M.galv); p.rotation.x = Math.PI / 2; p.position.set(x, (h - 0.15) / 2, top.z); posts.add(p);
        var f = cyl(0.16, 0.3, M.concrete, 28); f.position.set(x, 0.0, top.z); foots.add(f);
      });
      var a = world(x, -0.18, -S + 0.75), b = world(x, -0.18, -0.55);
      var br = tube([[x + 0.03, a.y * 0.35, a.z], [x + 0.03, (a.y * 0.35 + b.y * 0.95) / 2, (a.z + b.z) / 2], [x + 0.03, b.y * 0.95, b.z]], 0.018, M.galv); braces.add(br);
    });
    addPart('Front and rear posts', 'Vertical galvanised posts. The rear post is taller to give the tilt. Check them plumb and the tops in line before the purlins go on: every millimetre of error shows up as a wavy array.', 'File:Solar park inverter and mounts.jpg', posts, [0, 0, 0.5], root);
    addPart('Diagonal braces', 'Braces turn each frame into triangles so wind cannot rack it sideways. A frame without its brace sways and fatigues the bolts.', null, braces, [0.5, 0, 0], root);
    addPart('Concrete footings', 'Each post sits in a concrete footing (or is driven or screwed into the ground). Footing size comes from wind uplift, not only weight: a 6.6 kWp table catches a large wind load.', null, foots, [0, -0.35, 0], root);
    // cabling and MC4 connectors
    var cab = new THREE.Group(), cabMat = std({ color: 0x15171a, roughness: 0.6 });
    var c0 = world(-W / 2 + MW / 2, -0.03, -ML * 0.42), c1 = world(W / 2 - MW / 2, -0.03, -ML * 0.42), cb = world(fx[2], -0.18, -S + 0.75);
    cab.add(tube([[c0.x, c0.y - 0.03, c0.z], [0, c0.y - 0.04, c0.z], [c1.x, c1.y - 0.04, c1.z], [cb.x + 0.12, cb.y - 0.4, cb.z - 0.05], [cb.x + 0.12, 1.05, cb.z - 0.08]], 0.006, cabMat));
    cab.add(tube([[c0.x, c0.y - 0.06, c0.z + 0.1], [0, c0.y - 0.07, c0.z + 0.1], [c1.x, c1.y - 0.07, c1.z + 0.1], [cb.x + 0.16, cb.y - 0.45, cb.z - 0.05], [cb.x + 0.16, 1.05, cb.z - 0.08]], 0.006, std({ color: 0x7a1a1a, roughness: 0.6 })));
    for (var k2 = 0; k2 < 5; k2++) {
      var pc = world(-W / 2 + (k2 + 1) * (MW + gap) - gap / 2, -0.03, -ML * 0.42);
      var mc = lathe([[0, -0.03], [0.008, -0.03], [0.009, -0.01], [0.011, -0.005], [0.011, 0.02], [0.007, 0.03], [0, 0.03]], M.black, 16);
      mc.rotation.z = Math.PI / 2; mc.position.set(pc.x, pc.y - 0.03, pc.z); cab.add(mc);
    }
    addPart('DC cables and MC4 connectors', 'Double-insulated solar cable (4 or 6 mm²) joins the modules in series, plus to minus, through MC4 connectors. Crimp with the proper tool and click the halves fully home: a loose or mixed-brand connector heats up and is a leading cause of PV fires.', 'File:MC4 Connector Front and Top View.jpg', cab, [0, -0.25, 0.25], root);
    // combiner box on rear right post
    var cbx = new THREE.Group(), body = rbox(0.36, 0.42, 0.16, 0.02, M.grey); cbx.add(body);
    var wl = decal(0.08, 0.08, warnTex()); wl.position.set(0, 0.12, 0.081 + 0.004); cbx.add(wl);
    var pl = decal(0.22, 0.11, plateTex('DC COMBINER|1000 V DC|ISOLATE BEFORE OPENING')); pl.position.set(0, -0.04, 0.081 + 0.004); cbx.add(pl);
    for (var g2 = 0; g2 < 4; g2++) { var gd = lathe([[0, 0], [0.012, 0], [0.012, 0.02], [0.009, 0.03], [0, 0.03]], M.black, 12); gd.rotation.x = Math.PI; gd.position.set(-0.12 + g2 * 0.08, -0.21, 0); cbx.add(gd); }
    cbx.position.set(cb.x + 0.14, 1.0, cb.z - 0.18); cbx.rotation.y = 0;
    addPart('String combiner box', 'Collects the strings, with string fuses or breakers, a DC isolator and a surge protection device (SPD). It must be rated for the full open-circuit voltage on the coldest morning.', 'File:Photovoltaic Combiner Box 20140710 151643.jpg', cbx, [0.45, 0, 0.3], root);
    // earthing
    var ea = new THREE.Group(), e0 = world(fx[0], -0.18, -S + 0.75);
    ea.add(tube([[e0.x - 0.06, e0.y * 0.6, e0.z], [e0.x - 0.12, 0.4, e0.z + 0.2], [e0.x - 0.3, 0.05, e0.z + 0.4]], 0.006, M.greenyellow));
    var rod = cyl(0.008, 0.6, M.copper, 12); rod.position.set(e0.x - 0.3, 0.05, e0.z + 0.4); ea.add(rod);
    var clampE = cyl(0.016, 0.03, M.brass, 12); clampE.position.set(e0.x - 0.3, 0.2, e0.z + 0.4); ea.add(clampE);
    addPart('Equipotential bonding and earth rod', 'A green-and-yellow conductor bonds every frame and the structure to an earth electrode. It carries fault and lightning current to ground and keeps touch voltages low. Test it: the earth resistance target is usually below 10 ohms.', 'File:EU Wiring Colours.JPG', ea, [-0.45, 0, 0.3], root);
    return { group: root, parts: parts, cam: [6.8, 3.0, -5.6], target: [0, 0.9, -0.6] };
  }

  /* ================= MODEL: timber king-post roof truss ================= */
  function roofTruss() {
    var M = mats(), root = new THREE.Group(), parts = [];
    var span = 6, pitch = 25 * Math.PI / 180, rise = span / 2 * Math.tan(pitch), b = 0.05, d = 0.15, wallH = 0.9, y0 = wallH + 0.25;
    function member(x0, y0_, x1, y1, dd, m2) { var L = Math.hypot(x1 - x0, y1 - y0_), g = box(L, dd, b, m2 || M.timber); g.position.set((x0 + x1) / 2, (y0_ + y1) / 2, 0); g.rotation.z = Math.atan2(y1 - y0_, x1 - x0); return g; }
    function add(name, desc, ph, obj, off) { root.add(obj); parts.push({ name: name, desc: desc, photo: ph, obj: obj, off: off, at: AT[parts.length] }); }
    var AT = [[-1.5, 1.95, 0], [1.7, 1.15, 0], [0, 2.05, 0], [0.75, 1.6, 0], [0, 2.53, 0.03], [2.88, 1.18, 0.05], [-3, 0.45, 0.6], [3, 0.98, 0.6], [-3, 1.08, 0.6], [2.96, 1.1, 0.03], [-2.2, 1.62, 0.7], [1.4, 2.2, 0.4]];
    var top = grp(member(-span / 2 - 0.25, y0 - 0.25 * Math.tan(pitch), 0, y0 + rise, d), member(0, y0 + rise, span / 2 + 0.25, y0 - 0.25 * Math.tan(pitch), d));
    top.children.forEach(function (m) { m.position.y += d / 2 / Math.cos(pitch) - 0.02; });
    add('Top chords (rafters)', 'Two sloping members, 50 by 150 mm sawn timber. Under roof load they are in compression and also bend between joints where the purlins sit.', 'File:Timber roof truss, roof construction, town hall Duderstadt 01.jpg', top, [0, 0.35, 0]);
    var bot = grp(member(-span / 2 - 0.1, y0, span / 2 + 0.1, y0, d)); bot.children[0].position.y += -0.0;
    add('Bottom chord (tie beam)', 'The horizontal tie holds the feet of the rafters together. It is in tension: without it the rafters would spread and push the walls outwards.', 'File:Timber roof truss, roof construction, town hall Duderstadt 01.jpg', bot, [0, -0.3, 0]);
    var kp = grp(member(0, y0, 0, y0 + rise, 0.1)); add('King post', 'The central vertical. In this layout it hangs the middle of the tie beam from the apex, so it carries tension.', null, kp, [0, 0, 0.35]);
    var xs = span / 4, ys = y0 + rise / 2;
    var st = grp(member(0, y0, -xs, ys + 0.01, 0.1), member(0, y0, xs, ys + 0.01, 0.1));
    add('Struts', 'Diagonals from the foot of the king post to mid-rafter. They are in compression and halve the bending span of each rafter.', null, st, [0, 0, 0.55]);
    // nail plates
    var np = new THREE.Group(), npMat = std({ color: 0xb8bcc0, metalness: 1, roughness: 0.4, map: spangleTex() });
    [[-span / 2 + 0.05, y0 + 0.04, 0.42, 0.22], [span / 2 - 0.05, y0 + 0.04, 0.42, 0.22], [0, y0 + rise - 0.02, 0.34, 0.3], [0, y0 + 0.02, 0.36, 0.2], [-xs, ys + 0.04, 0.22, 0.2], [xs, ys + 0.04, 0.22, 0.2]].forEach(function (p) {
      [1, -1].forEach(function (s) { var pl = box(p[2], p[3], 0.0015, npMat); pl.position.set(p[0], p[1], s * (b / 2 + 0.001)); np.add(pl); });
    });
    add('Nail plates (gussets)', 'Galvanised punched-steel plates pressed into both faces of each joint. They transfer member forces through hundreds of small teeth. A missing or half-pressed plate is the usual weak point in a failed truss.', 'File:Punched metal plates.jpg', np, [0, 0, 0.3]);
    // bolts at heels
    var bolts = new THREE.Group();
    [-span / 2 + 0.12, span / 2 - 0.12].forEach(function (x) {
      var sh = cyl(0.006, b + 0.06, M.steel, 12); sh.rotation.x = Math.PI / 2; sh.position.set(x, y0 + 0.03, 0); bolts.add(sh);
      [1, -1].forEach(function (s) { var n = hexNut(0.02, 0.01, M.steel); n.rotation.x = Math.PI / 2; n.position.set(x, y0 + 0.03, s * (b / 2 + 0.012)); bolts.add(n); var w = cyl(0.016, 0.002, M.steel, 20); w.rotation.x = Math.PI / 2; w.position.set(x, y0 + 0.03, s * (b / 2 + 0.005)); bolts.add(w); });
    });
    add('Heel bolts', 'M12 bolts with washers through the heel joint, where the rafter thrust is largest. The washers spread the bearing so the nut does not crush the timber.', 'File:Steel floor joist bolted connection detail, Stone County Missouri, 2026-05-05.jpg', bolts, [0, 0, -0.35]);
    // walls with ring beam and wall plate
    var walls = new THREE.Group(), rb = new THREE.Group(), wp = new THREE.Group(), straps = new THREE.Group();
    [-span / 2, span / 2].forEach(function (x) {
      var w = box(0.2, wallH, 1.2, M.block); w.position.set(x, wallH / 2, 0); walls.add(w);
      var r = box(0.2, 0.15, 1.2, M.concrete); r.position.set(x, wallH + 0.075, 0); rb.add(r);
      var p = box(0.1, 0.05, 1.2, M.timber); p.position.set(x, wallH + 0.175, 0); wp.add(p);
      var s1 = box(0.03, 0.42, 0.002, M.galv); s1.position.set(x + (x < 0 ? 0.04 : -0.04), wallH + 0.2, b / 2 + 0.004); straps.add(s1);
      var s2 = s1.clone(); s2.position.z = -b / 2 - 0.004; straps.add(s2);
    });
    add('Masonry walls', 'Concrete block walls carry the truss reactions to the foundations. A truss puts only vertical load on them when the tie beam is intact.', null, walls, [0, -0.25, 0]);
    add('Ring beam', 'A reinforced concrete beam on top of the walls ties them together and spreads the point loads from each truss.', null, rb, [0, -0.12, 0]);
    add('Wall plate', 'Timber plate bolted to the ring beam. The truss bears on it, and it gives a level, nailable seat.', 'File:Sablière-Villemanoche.jpg', wp, [0, -0.05, 0.4]);
    add('Hold-down straps', 'Galvanised straps tie the truss down into the ring beam. On windy days roof suction can exceed the roof weight; without straps whole roofs lift off.', 'File:Hold-down-truss-connection.JPG', straps, [0, 0, 0.3]);
    // purlins and sheet
    var pur = new THREE.Group(), sh = new THREE.Group();
    [0.15, 0.45, 0.75].forEach(function (f) {
      [-1, 1].forEach(function (s) {
        var x = s * (span / 2) * (1 - f), y = y0 + rise * f + d / Math.cos(pitch) + 0.03;
        var p = box(0.05, 0.075, 1.4, M.timber); p.position.set(x, y, 0); p.rotation.z = -s * pitch; pur.add(p);
      });
    });
    add('Purlins', '50 by 75 mm timbers across the trusses, about 900 mm apart. They carry the roof sheets and pass the load to the top chords.', 'File:Common purlin framing.JPG', pur, [0, 0.3, 0]);
    [-1, 1].forEach(function (s) {
      var L = (span / 2 + 0.3) / Math.cos(pitch), geo = new THREE.PlaneGeometry(L, 1.4, 60, 1), pos = geo.attributes.position;
      for (var i = 0; i < pos.count; i++) pos.setZ(i, 0.012 * Math.sin(pos.getX(i) * 0 + pos.getY(i) * 0 + i * 0)); // flat, corrugation by texture
      var m = new THREE.Mesh(geo, std({ color: 0x9aa1a7, metalness: 0.85, roughness: 0.38, side: THREE.DoubleSide, map: canvasTex(256, 32, function (c, w, h) { for (var x = 0; x < w; x++) { var v = 150 + 60 * Math.sin(x / w * Math.PI * 2 * 18) | 0; c.fillStyle = 'rgb(' + v + ',' + v + ',' + (v + 6) + ')'; c.fillRect(x, 0, 1, h); } }) }));
      m.rotation.x = -Math.PI / 2; m.rotation.y = 0; var gg = new THREE.Group(); gg.add(m); m.rotation.set(-Math.PI / 2, 0, 0);
      var holder = new THREE.Group(); holder.add(m); m.rotation.set(0, 0, 0); m.rotation.x = -Math.PI / 2;
      holder.rotation.z = -s * pitch; holder.position.set(s * (span / 4 - 0.1), y0 + rise / 2 + d / Math.cos(pitch) + 0.1, 0);
      sh.add(holder);
    });
    sh.children.forEach(function (h) { h.children[0].scale.set(1, 1, 1); });
    add('Roof sheets', 'Pre-painted or galvanised corrugated iron sheets screwed to the purlins with washered roofing screws in the crests. They shed rain and resist wind suction only through their fixings.', null, sh, [0, 0.7, 0]);
    return { group: root, parts: parts, cam: [2.9, 2.4, 4.9], target: [0.45, 1.3, 0] };
  }

  /* ================= MODEL: 9 kg dry powder extinguisher ================= */
  function extinguisher() {
    var M = mats(), root = new THREE.Group(), parts = [];
    function add(name, desc, ph, obj, off) { root.add(obj); parts.push({ name: name, desc: desc, photo: ph, obj: obj, off: off }); }
    var R0 = 0.085, H0 = 0.48, y0 = 0.06;
    var body = lathe([[0, 0], [R0 - 0.01, 0], [R0, 0.012], [R0, H0 - 0.05], [R0 - 0.012, H0 - 0.02], [0.05, H0], [0.032, H0 + 0.012], [0.032, H0 + 0.03], [0, H0 + 0.03]], M.red, 64);
    body.position.y = y0; add('Steel cylinder', 'Welded steel shell, painted red, holding 9 kg of powder pressurised with nitrogen to about 15 bar. A dented or rusted cylinder must be taken out of service: it can burst.', 'File:1990 Wormald 9kg Dry Powder fire extinguisher.jpg', body, [0, -0.3, 0]);
    var lab = new THREE.Mesh(new THREE.CylinderGeometry(R0 + 0.0015, R0 + 0.0015, 0.22, 64, 1, true, -1.35, 2.7), std({ map: labelTex(), roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2 }));
    lab.position.y = y0 + 0.24; add('Label and colour band', 'The blue band marks dry powder. The label gives the fire classes, the four steps of use and the service record. Read it before a fire, not during one.', 'File:Dry Powder Fire Extinguisher with Sign and Instructions in Bahasa Indonesia.jpg', lab, [0, -0.3, 0.07]);
    var valve = new THREE.Group(), v0 = y0 + H0 + 0.03;
    valve.add(at(lathe([[0, 0], [0.03, 0], [0.03, 0.02], [0.026, 0.025], [0.026, 0.06], [0.02, 0.07], [0, 0.07]], M.chrome, 32), 0, v0, 0));
    var outlet = cyl(0.012, 0.05, M.chrome, 16); outlet.rotation.z = Math.PI / 2; outlet.position.set(0.045, v0 + 0.035, 0); valve.add(outlet);
    add('Valve head', 'Chrome-plated brass valve screwed into the neck. When the lever is squeezed it opens and powder flows up the siphon tube and out of the hose.', 'File:Fire extinguisher valve.png', valve, [0, 0.08, 0]);
    var handle = profile([[0, 0], [0.16, 0], [0.16, 0.012], [0.02, 0.012], [0.02, 0.03], [0, 0.03]], 0.026, M.black); handle.rotation.y = 0; handle.position.set(-0.1, v0 + 0.045, 0); handle.rotation.y = Math.PI; handle.position.x = 0.06;
    add('Carrying handle', 'The fixed lower handle. Carry the extinguisher by this, never by the lever.', null, handle, [0, 0.12, 0]);
    var lever = profile([[0, 0], [0.17, 0.03], [0.17, 0.042], [0.02, 0.018], [0, 0.018]], 0.024, M.black); lever.position.set(-0.1, v0 + 0.085, 0); lever.rotation.y = 0;
    add('Squeeze lever', 'The upper lever. Squeezing it towards the handle opens the valve; releasing it stops the flow, so you can use the powder in bursts.', null, lever, [0, 0.17, 0]);
    var pin = new THREE.Group(), ring = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.0025, 8, 24), M.chrome); ring.position.set(0.02, v0 + 0.078, 0.03); pin.add(ring);
    var shaft = cyl(0.0025, 0.06, M.chrome, 8); shaft.rotation.x = Math.PI / 2; shaft.position.set(0.02, v0 + 0.078, 0.0); pin.add(shaft);
    var seal = new THREE.Mesh(new THREE.TorusGeometry(0.008, 0.0012, 6, 16), std({ color: 0xf2c500, roughness: 0.5 })); seal.position.set(0.02, v0 + 0.07, -0.03); pin.add(seal);
    add('Safety pin and tamper seal', 'The pin locks the lever. The plastic seal shows it has not been pulled. A broken seal means the unit may be partly empty: report it.', 'File:DES offers fire extinguisher training (6399255).jpg', pin, [0, 0.07, 0.12]);
    var gauge = new THREE.Group(); gauge.add(lathe([[0, 0], [0.022, 0], [0.022, 0.012], [0, 0.012]], M.chrome, 24));
    var face = new THREE.Mesh(new THREE.CircleGeometry(0.019, 32), std({ map: gaugeTex(), roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -2 })); face.rotation.x = -Math.PI / 2; face.rotation.z = 0; face.position.y = 0.0125; gauge.add(face);
    gauge.rotation.x = Math.PI / 2; gauge.position.set(-0.03, v0 + 0.04, 0.018);
    add('Pressure gauge', 'The needle must sit in the green band. In the red on the left the unit has lost pressure and will not discharge fully.', null, gauge, [0, 0.05, 0.14]);
    var hose = tube([[0.07, v0 + 0.035, 0], [0.11, v0 + 0.02, -0.01], [0.1, v0 - 0.12, -0.04], [0.09, y0 + 0.18, -0.05]], 0.009, M.black); add('Discharge hose', 'Rubber hose that lets you aim the powder while the cylinder stays upright. Check for cracks and blockages at each inspection.', null, hose, [0.16, 0, 0]);
    var noz = lathe([[0, 0], [0.012, 0], [0.012, 0.03], [0.016, 0.06], [0.01, 0.06], [0, 0.04]], M.black, 20); noz.rotation.z = Math.PI; noz.position.set(0.09, y0 + 0.18, -0.05); add('Nozzle', 'Shapes the powder jet. Aim at the base of the flames from about 2 to 3 m and sweep across.', 'File:1989 Wormald 0.9kg Foray dry powder fire extinguisher.jpg', noz, [0.24, -0.06, 0]);
    var siph = cyl(0.006, H0 - 0.04, std({ color: 0xd9dbdd, roughness: 0.4 }), 12); siph.position.set(0, y0 + 0.04 + (H0 - 0.04) / 2, 0); add('Siphon tube', 'Inside the cylinder it reaches almost to the bottom, so the gas pushes powder up through it. This is why the unit must be used upright.', null, siph, [0, 0.06, 0]);
    var foot = lathe([[0, 0], [R0 + 0.004, 0], [R0 + 0.004, 0.065], [R0 - 0.004, 0.065], [R0 - 0.004, 0.01], [0, 0.01]], M.plastic, 48); add('Base ring', 'Plastic foot that keeps the cylinder bottom off wet floors, slowing corrosion.', null, foot, [0, -0.4, 0]);
    var br = new THREE.Group(); br.add(at(box(0.06, 0.12, 0.004, M.galv), 0, y0 + 0.36, -R0 - 0.03)); br.add(at(new THREE.Mesh(new THREE.TorusGeometry(R0 + 0.006, 0.004, 6, 40, Math.PI * 1.2), M.galv), 0, y0 + 0.36, 0));
    br.children[1].rotation.x = Math.PI / 2; br.children[1].rotation.z = Math.PI * 0.4 + Math.PI;
    add('Wall bracket', 'Holds the unit with the handle at about 1 to 1.5 m above the floor, near an exit, so you can reach it on the way out and keep your escape route behind you.', null, br, [0, 0, -0.22]);
    return { group: root, parts: parts, cam: [0.85, 0.7, 1.45], target: [0, 0.3, 0] };
  }

  function mapMat(m, f) { return Array.isArray(m) ? m.map(f) : f(m); }
  var BUILD = { pvtable: pvTable, rooftruss: roofTruss, extinguisher: extinguisher };

  /* ---------------- environment ---------------- */
  function envMap(renderer) {
    var c = document.createElement('canvas'); c.width = 1024; c.height = 512; var x = c.getContext('2d');
    var g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#7fa6d6'); g.addColorStop(0.48, '#dfe8f2'); g.addColorStop(0.52, '#9c9a92'); g.addColorStop(1, '#55534e');
    x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
    x.filter = 'blur(14px)'; x.fillStyle = '#ffffff'; x.fillRect(150, 90, 220, 90); x.fillRect(640, 70, 260, 110); x.filter = 'none';
    var s = x.createRadialGradient(780, 120, 2, 780, 120, 50); s.addColorStop(0, '#fffbe8'); s.addColorStop(1, 'rgba(255,251,232,0)'); x.fillStyle = s; x.fillRect(700, 40, 160, 160);
    var t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.encoding = THREE.sRGBEncoding;
    var pm = new THREE.PMREMGenerator(renderer); var e = pm.fromEquirectangular(t).texture; pm.dispose(); return e;
  }

  /* ---------------- shared close-up renderer ---------------- */
  var CZ = null;
  function closeup() {
    if (CZ) return CZ;
    var r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.outputEncoding = THREE.sRGBEncoding; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.85; r.physicallyCorrectLights = true;
    var sc = new THREE.Scene(); sc.environment = envMap(r);
    sc.add(new THREE.HemisphereLight(0xffffff, 0x666666, 0.6)); var d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(2, 3, 2); sc.add(d);
    var cam = new THREE.PerspectiveCamera(35, 1, 0.001, 100);
    CZ = { r: r, sc: sc, cam: cam, obj: null, host: null };
    return CZ;
  }

  /* ---------------- viewer ---------------- */
  function Viewer(el) {
    this.el = el; this.kind = el.dataset.model; this.ready = false; this.apart = 0; this.target = 0; this.spin = false; this.sel = -1;
    el.innerHTML = '<div class="vw"><canvas class="main"></canvas><div class="bar"><button class="ta">Take apart</button><button class="sp">Turn slowly</button><button class="rs">Reset view</button></div><div class="plist"></div><svg class="lead"><line stroke="#1f5fbf" stroke-width="1.5"/></svg><div class="callout"><span class="x">&times;</span><h4></h4><div class="cz"><div class="c3"></div><div class="ph"></div></div><div class="cr"></div><p class="ds"></p></div></div>';
  }
  Viewer.prototype.start = function () {
    var self = this;
    if (this.starting) return this.starting;
    if (!webgl()) { this.el.querySelector('.vw').innerHTML = '<div class="msg">This browser cannot show 3D (WebGL is off). The parts are described in the text.</div>'; this.ready = true; return (this.starting = Promise.resolve()); }
    this.starting = loadThree().then(function () { self.build(); });
    return this.starting;
  };
  Viewer.prototype.build = function () {
    var self = this, el = this.el, cv = el.querySelector('canvas.main');
    var r = this.r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
    r.outputEncoding = THREE.sRGBEncoding; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.82; r.physicallyCorrectLights = true;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.setClearColor(0xffffff, 1);
    var sc = this.sc = new THREE.Scene(); sc.environment = envMap(r);
    var m = this.m = BUILD[this.kind]();
    sc.add(m.group);
    sc.add(new THREE.HemisphereLight(0xffffff, 0x8a8a80, 0.3));
    var bb = new THREE.Box3().setFromObject(m.group), size = bb.getSize(new THREE.Vector3()), ctr = bb.getCenter(new THREE.Vector3()), rad = size.length() / 2;
    var sun = new THREE.DirectionalLight(0xffffff, 2.0); sun.position.set(ctr.x + rad, ctr.y + rad * 2, ctr.z + rad * 1.2); sun.target.position.copy(ctr);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); var sc2 = sun.shadow.camera; sc2.left = -rad * 1.3; sc2.right = rad * 1.3; sc2.top = rad * 1.3; sc2.bottom = -rad * 1.3; sc2.near = 0.01; sc2.far = rad * 6; sun.shadow.bias = -0.0004;
    sc.add(sun); sc.add(sun.target);
    if (!m.noGround) { var gp = new THREE.Mesh(new THREE.PlaneGeometry(rad * 8, rad * 8), new THREE.ShadowMaterial({ opacity: 0.22 })); gp.rotation.x = -Math.PI / 2; gp.position.y = bb.min.y - 0.001; gp.receiveShadow = true; sc.add(gp); }
    m.group.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    // per-part material clones so fading one part does not fade others
    m.parts.forEach(function (p, i) {
      p.base = p.obj.position.clone(); p.idx = i;
      p.obj.traverse(function (o) { if (o.isMesh) { o.material = mapMat(o.material, function (m) { m = m.clone(); m.userData.op = m.opacity; m.userData.tr = m.transparent; return m; }); o.userData.part = i; } });
      var tgt = p.obj; if (!p.at && p.obj.children && p.obj.children.length > 1) { var kids = p.obj.children; tgt = kids[Math.min(kids.length - 1, Math.floor(((i * 0.618 + 0.3) % 1) * kids.length))]; }
      var b2 = new THREE.Box3().setFromObject(tgt); p.anchor = p.at ? new THREE.Vector3().fromArray(p.at) : b2.getCenter(new THREE.Vector3());
      p.anchor = p.obj.parent.worldToLocal(p.anchor.clone()).sub(p.obj.position); // anchor relative to part position in parent space
      p.offV = new THREE.Vector3().fromArray(p.off || [0, 0, 0]);
    });
    var cam = this.cam = new THREE.PerspectiveCamera(38, 1, 0.01, 200); cam.position.fromArray(m.cam);
    var ctl = this.ctl = new THREE.OrbitControls(cam, cv); ctl.target.fromArray(m.target); ctl.enableDamping = true; ctl.update();
    this.home = { p: cam.position.clone(), t: ctl.target.clone() };
    // UI
    var pl = el.querySelector('.plist');
    m.parts.forEach(function (p, i) { var d = document.createElement('div'); d.textContent = (i + 1) + '. ' + p.name; d.onclick = function () { self.select(i); }; pl.appendChild(d); });
    this.pins = m.parts.map(function (p, i) { var d = document.createElement('div'); d.className = 'pin'; d.textContent = i + 1; d.onclick = function (e) { e.stopPropagation(); self.select(i); }; el.querySelector('.vw').appendChild(d); return d; });
    el.querySelector('.ta').onclick = function () { self.target = self.target ? 0 : 1; this.classList.toggle('on', !!self.target); this.textContent = self.target ? 'Put together' : 'Take apart'; };
    el.querySelector('.sp').onclick = function () { self.spin = !self.spin; this.classList.toggle('on', self.spin); };
    el.querySelector('.rs').onclick = function () { cam.position.copy(self.home.p); ctl.target.copy(self.home.t); ctl.update(); self.select(-1); };
    el.querySelector('.callout .x').onclick = function () { self.select(-1); };
    var ray = new THREE.Raycaster(), down = null;
    cv.addEventListener('pointerdown', function (e) { down = [e.clientX, e.clientY]; });
    cv.addEventListener('pointerup', function (e) {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
      var rc = cv.getBoundingClientRect(), v = new THREE.Vector2((e.clientX - rc.left) / rc.width * 2 - 1, -(e.clientY - rc.top) / rc.height * 2 + 1);
      ray.setFromCamera(v, cam); var hit = ray.intersectObjects(m.group.children, true).filter(function (h) { return h.object.userData.part != null; })[0];
      self.select(hit ? hit.object.userData.part : -1);
    });
    this.resize(); this.ready = true;
    var loop = function () { requestAnimationFrame(loop); if (!el.offsetParent && !document.documentElement.classList.contains('printing')) return; self.frame(); };
    loop();
    var ro = window.ResizeObserver ? new ResizeObserver(function () { self.resize(); }) : null; if (ro) ro.observe(el);
    document.addEventListener('slidefit', function () { self.resize(); self.frame(); });
  };
  Viewer.prototype.resize = function () {
    if (!this.r) return;
    var cv = this.el.querySelector('canvas.main'), w = cv.clientWidth || 600, h = cv.clientHeight || 400;
    var pr = Math.min(2.5, (window.devicePixelRatio || 1) * (document.documentElement.classList.contains('printing') ? 1.6 : (window.DECK_SCALE || 1)));
    this.r.setPixelRatio(pr); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
  };
  Viewer.prototype.select = function (i) {
    var self = this, m = this.m; this.sel = i;
    this.el.querySelectorAll('.plist div').forEach(function (d, j) { d.classList.toggle('on', j === i); });
    m.parts.forEach(function (p, j) {
      p.obj.traverse(function (o) { if (o.isMesh) mapMat(o.material, function (mm) { if (i < 0 || j === i) { mm.opacity = mm.userData.op; mm.transparent = mm.userData.tr; mm.depthWrite = !mm.userData.tr; } else { mm.transparent = true; mm.opacity = 0.14 * (mm.userData.op || 1); mm.depthWrite = false; } mm.needsUpdate = true; return mm; }); });
    });
    var co = this.el.querySelector('.callout');
    if (i < 0) { co.classList.remove('open'); this.el.querySelector('svg.lead line').setAttribute('x1', -10); if (CZ && CZ.host === this) CZ.obj = null; return; }
    var p = m.parts[i];
    co.querySelector('h4').textContent = (i + 1) + '. ' + p.name; co.querySelector('.ds').textContent = p.desc; co.classList.add('open');
    co.querySelector('.cr').textContent = '';
    var ph = co.querySelector('.ph'); ph.innerHTML = p.photo ? '<div class="mut small" style="padding:8px">Loading photo</div>' : '<div class="mut small" style="padding:8px">No photo for this part.</div>';
    if (p.photo) photo(p.photo).then(function (d) {
      if (self.sel !== i) return;
      if (!d) { ph.innerHTML = '<div class="mut small" style="padding:8px">Photo not available offline.</div>'; return; }
      ph.innerHTML = '<img alt="' + p.name + '" src="' + d.url + '">';
      co.querySelector('.cr').innerHTML = 'Photo: ' + d.author + ', <a href="' + d.page + '" target="_blank" rel="noopener">Wikimedia Commons</a>, ' + d.lic;
    });
    // close-up
    var z = closeup(); z.host = this;
    var host = co.querySelector('.c3'); if (z.r.domElement.parentNode !== host) host.appendChild(z.r.domElement);
    if (z.obj) z.sc.remove(z.obj);
    var cl = p.obj.clone(true); cl.traverse(function (o) { if (o.isMesh) { o.material = mapMat(o.material, function (m) { m = m.clone(); m.opacity = m.userData.op == null ? 1 : m.userData.op; m.transparent = !!m.userData.tr; m.depthWrite = !m.transparent; return m; }); } });
    cl.position.set(0, 0, 0); cl.rotation.copy(p.obj.rotation);
    var holder = new THREE.Group(); holder.add(cl);
    var bb = new THREE.Box3().setFromObject(holder), c = bb.getCenter(new THREE.Vector3()), s = bb.getSize(new THREE.Vector3()), mx = Math.max(s.x, s.y, s.z) || 1;
    cl.position.sub(c); var outer = new THREE.Group(); outer.add(holder); z.sc.add(outer); z.obj = outer;
    z.cam.position.set(0, mx * 0.6, mx * 1.9); z.cam.lookAt(0, 0, 0);
    var w = host.clientWidth || 150, h = host.clientHeight || 120; z.r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); z.r.setSize(w, h, false); z.r.domElement.style.width = '100%'; z.r.domElement.style.height = '100%'; z.cam.aspect = w / h; z.cam.updateProjectionMatrix();
    if (window.mathify) window.mathify(co);
  };
  Viewer.prototype.frame = function () {
    if (!this.r) return;
    var m = this.m, self = this;
    this.apart += (this.target - this.apart) * 0.12;
    m.parts.forEach(function (p) { p.obj.position.copy(p.base).addScaledVector(p.offV, self.apart); });
    if (this.spin) { var o = this.ctl.target, cp = this.cam.position.clone().sub(o); cp.applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.004); this.cam.position.copy(o).add(cp); }
    this.ctl.update();
    this.r.render(this.sc, this.cam);
    // pins in untransformed viewer pixels
    var cv = this.el.querySelector('canvas.main'), W = cv.clientWidth, Hh = cv.clientHeight, v = new THREE.Vector3(), selPos = null;
    m.parts.forEach(function (p, i) {
      v.copy(p.anchor).add(p.obj.position); p.obj.parent.localToWorld(v); v.project(self.cam);
      var x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * Hh, pin = self.pins[i];
      pin.style.left = x + 'px'; pin.style.top = y + 'px'; pin.style.display = v.z < 1 && x > 0 && x < W && y > 0 && y < Hh ? 'block' : 'none';
      if (i === self.sel) selPos = [x, y];
    });
    var co = this.el.querySelector('.callout'), ln = this.el.querySelector('svg.lead line');
    if (selPos && co.classList.contains('open') && co.offsetParent) {
      var cx = co.offsetLeft + co.offsetWidth, cy = co.offsetTop + 20;
      ln.setAttribute('x1', selPos[0]); ln.setAttribute('y1', selPos[1]); ln.setAttribute('x2', cx); ln.setAttribute('y2', cy);
    } else { ln.setAttribute('x1', -10); ln.setAttribute('x2', -10); }
    if (CZ && CZ.host === this && CZ.obj && this.sel >= 0) { CZ.obj.rotation.y += 0.01; CZ.r.render(CZ.sc, CZ.cam); }
  };

  Models3D.mount = function (el) {
    if (el._v) return el._v.start();
    var v = el._v = new Viewer(el); viewers.push(v); return v.start();
  };
  Models3D.prepareAll = function () {
    var els = document.querySelectorAll('.m3d[data-model]');
    if (!els.length) return Promise.resolve();
    return Promise.all(Array.prototype.map.call(els, function (e) { return Models3D.mount(e); })).then(function () {
      viewers.forEach(function (v) { v.select(-1); v.resize(); v.frame(); });
    }).catch(function (e) { console.warn('3D prepare', e); });
  };
})();
