/* HB Studio v3 — studio.js
   "Walk the studio": a first-person walk through a film studio. One room per project.
   Desktop: mouse looks (pointer lock, or drag), WASD / arrows walk, click the floor to go there.
   Touch: drag to look, tap a doorway or the floor to go there. Click/tap a frame to open it large.
   Used on studio.html ONLY. A list view is the fallback (and a toggle). */
(function () {
  'use strict';
  var HB = window.HB, $ = HB.$, shell = $('#studio-shell');
  var body = document.body;
  var coarse = window.matchMedia('(pointer:coarse)').matches;
  var reduce = HB.reduce;

  function toList(msg) {
    body.classList.add('list-mode');
    var n = $('#gl-note'); if (n && msg) { n.hidden = false; n.textContent = msg; }
    var l = $('#loading'); if (l) l.classList.add('done');
  }
  function toWalk() { body.classList.remove('list-mode'); var n = $('#gl-note'); if (n) n.hidden = true; if (api && api.resize) api.resize(); }
  var api = null;

  HB.onReady(function () {
    if (!HB.content || !HB.content.projects || !HB.content.projects.length) { toList(); return; }
    Promise.all([import('three'), import('three/addons/geometries/RoundedBoxGeometry.js'), import('three/addons/objects/Reflector.js'), import('three/addons/postprocessing/EffectComposer.js'), import('three/addons/postprocessing/RenderPass.js'), import('three/addons/postprocessing/UnrealBloomPass.js'), import('three/addons/postprocessing/OutputPass.js')])
      .then(function (m) { try { api = build(m[0], Object.assign({}, m[1], m[2], m[3], m[4], m[5], m[6])); } catch (e) { console.warn('[hb] studio unavailable:', e); toList(HB.ui('studio.nogl')); } })
      .catch(function (e) { console.warn('[hb] three failed to load:', e); toList(HB.ui('studio.nogl')); });
  });
  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-view-list]')) { if (api && api.unlock) api.unlock(); toList(); }
    if (e.target.closest('[data-view-walk]')) { if (api) toWalk(); }
  });

  function build(THREE, X) {
    var canvas = document.createElement('canvas'); shell.insertBefore(canvas, shell.firstChild);
    var renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { canvas.remove(); throw e; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
    var scene = new THREE.Scene(); scene.fog = new THREE.Fog(0x2c2a38, 45, 130);
    var camera = new THREE.PerspectiveCamera(60, 1, .05, 220); camera.rotation.order = 'YXZ';
    var world = new THREE.Group(); scene.add(world);

    /* ── the plan ──────────────────────────────────────────────────────────
       A Persian courtyard (hayat) at dusk: strict symmetry on one axis, one module
       (peymun) repeated, a long pool (howz), four quiet chambers on each side and a
       single great iwan at the end. Every opening is the SAME arch, only scaled. */
    var M = 7.2, HX = 8, WALL = 7, WT = .9, OPEN = 2.5, SPRING = 2.4, DEPTH = 5, RH = 2.9;
    var projects = HB.content.projects, perSide = Math.ceil(projects.length / 2);
    var Z0 = 9, ZB = 2, ZN = ZB - M * perSide - 2.4, IH = 4, IS = 4.2, ID = 7, PISH = 10.6;
    var EYE = 1.62, POOL = { x: 1.25, z0: ZB - 1.5, z1: ZN + 7 };
    var clickables = [], blockers = [], frames = [], plaqueTexs = [], signTexs = [], rooms = [], rects = [], cols = [], sources = [];

    /* ── textures, all drawn in code ── */
    function ctex(w, h, fn, srgb, rx, ry) { var c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); var t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rx) t.repeat.set(rx, ry || rx); t.anisotropy = 8; return t; }
    var seed = 7; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    function clouds(g, w, h, a) { // soft tileable mottling: hand-trowelled plaster, stone
      [4, 8, 16, 64].forEach(function (n, k) {
        var c = document.createElement('canvas'); c.width = c.height = n + 1; var q = c.getContext('2d'), d = q.createImageData(n + 1, n + 1), v = [];
        for (var y = 0; y <= n; y++) for (var x = 0; x <= n; x++) { var i = (y % n) * n + (x % n); if (v[i] == null) v[i] = rnd() * 255; var o = (y * (n + 1) + x) * 4; d.data[o] = d.data[o + 1] = d.data[o + 2] = v[i]; d.data[o + 3] = 255; }
        q.putImageData(d, 0, 0); g.globalAlpha = a / (k + 1); g.globalCompositeOperation = 'soft-light'; g.imageSmoothingEnabled = true; g.drawImage(c, .5, .5, n, n, 0, 0, w, h);
      }); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    }
    var plasterT = ctex(512, 512, function (g, w, h) { g.fillStyle = '#cfc3b0'; g.fillRect(0, 0, w, h); clouds(g, w, h, .2); }, true, .25);
    var plasterB = ctex(512, 512, function (g, w, h) { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); clouds(g, w, h, 1); }, false, .5);
    function slabs(base, joint, a) { return function (g, w, h) { g.fillStyle = base; g.fillRect(0, 0, w, h); clouds(g, w, h, a); for (var i = 0; i < 2; i++) for (var j = 0; j < 2; j++) { g.fillStyle = 'rgba(' + (rnd() > .5 ? '255,240,215' : '40,25,10') + ',' + (rnd() * .07) + ')'; g.fillRect(i * w / 2, j * h / 2, w / 2, h / 2); } g.fillStyle = joint; for (i = 0; i < 2; i++) { g.fillRect(i * w / 2, 0, 2, h); g.fillRect(0, i * h / 2, w, 2); } }; }
    var floorT = ctex(1024, 1024, slabs('#8d857a', 'rgba(40,32,24,.6)', .3), true, 1 / 2.4);
    var stoneT = ctex(512, 512, slabs('#9a8f80', 'rgba(50,40,30,.3)', .35), true, 1 / 2.4);
    var tileT = ctex(512, 512, function (g, w) { // eight-fold star and cross, the one tiled surface in the building
      g.fillStyle = '#0d3f52'; g.fillRect(0, 0, w, w);
      function star(cx, cy, R, fill, line) { g.beginPath(); for (var i = 0; i < 16; i++) { var a = i * Math.PI / 8, r = i % 2 ? R * .765 : R; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } g.closePath(); g.fillStyle = fill; g.fill(); g.strokeStyle = line; g.lineWidth = 5; g.stroke(); }
      [[.5, .5], [0, 0], [1, 0], [0, 1], [1, 1]].forEach(function (p) { star(p[0] * w, p[1] * w, w * .33, '#1b7f8a', '#e6d3ac'); star(p[0] * w, p[1] * w, w * .17, '#123a63', '#d2a760'); star(p[0] * w, p[1] * w, w * .06, '#e6d3ac', '#d2a760'); });
      clouds(g, w, w, .4);
    }, true, 1 / 1.1);
    var glowTex = ctex(256, 256, function (g, w) { var r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,205,140,.8)'); r.addColorStop(.4, 'rgba(255,180,105,.26)'); r.addColorStop(1, 'rgba(255,170,90,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }, true);
    var S = function (o) { return new THREE.MeshStandardMaterial(o); };
    var MAT = {
      plaster: S({ map: plasterT, bumpMap: plasterB, bumpScale: .6, roughness: .93, side: THREE.DoubleSide }),
      floor: S({ map: floorT, roughness: .26, metalness: .05 }), stone: S({ map: stoneT, roughness: .55 }),
      tile: S({ map: tileT, roughness: .22, metalness: .05 }), brass: S({ color: 0xc8954e, roughness: .28, metalness: 1 }),
      walnut: S({ color: 0x3a2417, roughness: .5 }), dark: S({ color: 0x141416, roughness: .42, metalness: .5 }), glass: S({ color: 0x0b1420, roughness: .05, metalness: .9 }),
      frame: S({ color: 0x1a1512, roughness: .4, metalness: .3 }), mat: S({ color: 0xefe6d6, roughness: .9 }), black: S({ color: 0x141416, roughness: .5 }),
      cypress: S({ color: 0x1f3a28, roughness: 1 }), lamp: new THREE.MeshBasicMaterial({ color: 0xffd9a0 }), led: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, .98, .52) })
    };

    /* ── sky: the open centre of the plan. Also lights and reflects in everything ── */
    var sky = new THREE.Mesh(new THREE.SphereGeometry(150, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec3 d; float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);} void main(){ vec3 n=normalize(d); float y=max(n.y,0.); vec3 c=mix(vec3(.95,.50,.25),vec3(.50,.30,.38),smoothstep(0.,.20,y)); c=mix(c,vec3(.10,.15,.33),smoothstep(.14,.52,y)); c=mix(c,vec3(.022,.042,.13),smoothstep(.45,1.,y)); c+=vec3(.5,.24,.08)*pow(max(dot(n,normalize(vec3(-.75,.12,-.6))),0.),6.); c*=.5; gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
    scene.add(sky);
    (function () { var a = []; for (var i = 0; i < 520; i++) { var t = rnd() * 6.283, y = .3 + rnd() * .7, q = Math.sqrt(1 - y * y); a.push(Math.cos(t) * q * 140, y * 140, Math.sin(t) * q * 140); } var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xdfe6ff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: .55, fog: false, depthWrite: false }))); })();
    (function () { var s = new THREE.Scene(), m = sky.clone(); s.add(m); var pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(s, .03, .1, 400).texture; pm.dispose(); })();
    scene.add(new THREE.HemisphereLight(0x8794c4, 0x6b5440, .5));
    var sun = new THREE.DirectionalLight(0xffb482, 1.15); sun.position.set(-17, 19, 8); sun.target.position.set(2, 0, (Z0 + ZN) / 2); sun.castShadow = true;
    sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048); var sc = sun.shadow.camera; sc.left = -30; sc.right = 30; sc.top = 26; sc.bottom = -26; sc.near = 1; sc.far = 80; sun.shadow.bias = -.0006; sun.shadow.normalBias = .05; sun.shadow.radius = 5; scene.add(sun, sun.target);

    /* ── the one arch: a four-centred panj-o-haft, unit half-span ── */
    var ARCH = (function () {
      var r1 = .6, th = 50 * Math.PI / 180, r2 = 3, n = 14, pts = [], c1 = 1 - r1, tx = c1 + r1 * Math.cos(th), ty = r1 * Math.sin(th), cx = tx - r2 * Math.cos(th), cy = ty - r2 * Math.sin(th), a1 = Math.acos(-cx / r2), i;
      for (i = 0; i <= n; i++) pts.push([c1 + r1 * Math.cos(th * i / n), r1 * Math.sin(th * i / n)]);
      for (i = 1; i <= n; i++) { var a = th + (a1 - th) * i / n; pts.push([cx + r2 * Math.cos(a), cy + r2 * Math.sin(a)]); }
      pts[pts.length - 1][0] = 0; return pts.concat(pts.slice(0, -1).reverse().map(function (p) { return [-p[0], p[1]]; }));
    })();
    function archLine(cx, half, sp) { return [[cx + half, 0]].concat(ARCH.map(function (p) { return [cx + p[0] * half, sp + p[1] * half]; }), [[cx - half, 0]]); }
    function shapeOf(pts) { var s = new THREE.Shape(); pts.forEach(function (p, i) { if (i) s.lineTo(p[0], p[1]); else s.moveTo(p[0], p[1]); }); s.closePath(); return s; }
    function mesh(geo, mat, x, y, z, ry, parent, noShadow) { var m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); m.rotation.y = ry || 0; m.castShadow = !noShadow; m.receiveShadow = true; (parent || world).add(m); return m; }
    function box(w, h, d, mat, x, y, z, parent) { // uv in metres so stone keeps its scale
      var g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, n = g.attributes.normal; for (var i = 0; i < uv.count; i++) { var nx = Math.abs(n.getX(i)) > .5, ny = Math.abs(n.getY(i)) > .5; uv.setXY(i, uv.getX(i) * (nx ? d : w), uv.getY(i) * (ny ? d : h)); }
      return mesh(g, mat, x, y, z, 0, parent);
    }
    function cyl(rt, rb, h, seg, mat, x, y, z, parent) { return mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z, 0, parent); }
    // wall in local XY with arched openings [{c, half, sp}], extruded by t towards -z
    function archWall(W, H, opens, t, mat, parent) {
      var pts = [[0, 0]]; opens.forEach(function (o) { pts = pts.concat(archLine(o.c, o.half, o.sp).reverse()); }); pts.push([W, 0], [W, H], [0, H]);
      return mesh(new THREE.ExtrudeGeometry(shapeOf(pts), { depth: t, bevelEnabled: false }), mat, 0, 0, -t, 0, parent);
    }
    function vault(half, sp, depth, parent, z) { // the arch swept backwards: walls and ceiling are one continuous surface
      var L = archLine(0, half, sp), pos = [], uv = [], idx = [], s = 0;
      L.forEach(function (p, i) { if (i) s += Math.hypot(p[0] - L[i - 1][0], p[1] - L[i - 1][1]); pos.push(p[0], p[1], z, p[0], p[1], z - depth); uv.push(s, 0, s, depth); if (i) { var a = i * 2; idx.push(a - 2, a - 1, a, a, a - 1, a + 1); } });
      var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return mesh(g, MAT.plaster, 0, 0, 0, 0, parent);
    }
    function backWall(half, sp, parent, z) { return mesh(new THREE.ShapeGeometry(shapeOf(archLine(0, half, sp))), MAT.plaster, 0, 0, z, 0, parent); }
    function ledArch(half, sp, z, parent, r) { var c = new THREE.CurvePath(), L = archLine(0, half, sp); for (var i = 1; i < L.length; i++) c.add(new THREE.LineCurve3(new THREE.Vector3(L[i - 1][0], L[i - 1][1], z), new THREE.Vector3(L[i][0], L[i][1], z))); return mesh(new THREE.TubeGeometry(c, 220, r || .018, 5), MAT.led, 0, 0, 0, 0, parent, true); }
    function wash(w, h, x, y, z, op, parent, ry) { var m = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: op, fog: false }), x, y, z, ry, parent, true); m.receiveShadow = false; return m; }
    function source(par, x, y, z, i, d) { par.updateWorldMatrix(true, false); sources.push({ p: par.localToWorld(new THREE.Vector3(x, y, z)), i: i, d: d }); }
    function signMesh(cv, w, h, par, x, y, z, ry, ud) { var t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; var m = mesh(new THREE.PlaneGeometry(w, h), S({ map: t, roughness: .5, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .35 }), x, y, z, ry, par, true); if (ud) { m.userData = ud; clickables.push(m); } return { canvas: cv, tex: t, mesh: m }; }
    function wrap(ctx, text, maxW, rtl) {
      var words = String(text).split(/\s+/), lines = [], cur = '';
      words.forEach(function (w) { var t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; });
      if (cur) lines.push(cur); return lines;
    }
    var FONTS = function () { return HB.lang === 'fa' ? { disp: '"Yekan Bakh","Dana",sans-serif', body: '"Dana",sans-serif', lab: '"Dana",sans-serif' } : { disp: '"Yekan Bakh",Georgia,serif', body: '"Dana",system-ui,sans-serif', lab: '"Dana",system-ui,sans-serif' }; };
    function drawPlaque(p, i, canvas) {
      var c = canvas || document.createElement('canvas'); c.width = 1024; c.height = 768; var g = c.getContext('2d'), F = FONTS(), fa = HB.lang === 'fa';
      var bg = g.createLinearGradient(0, 0, 0, 768); bg.addColorStop(0, '#14223a'); bg.addColorStop(1, '#0a1322'); g.fillStyle = bg; g.fillRect(0, 0, 1024, 768);
      g.strokeStyle = 'rgba(156,192,234,.7)'; g.lineWidth = 3; g.strokeRect(22, 22, 980, 724);
      g.strokeStyle = 'rgba(170,196,228,.12)'; g.lineWidth = 1.5; g.strokeRect(34, 34, 956, 700);
      g.direction = fa ? 'rtl' : 'ltr'; g.textAlign = fa ? 'right' : 'left'; var X = fa ? 970 : 54, maxW = 916, y = 96;
      g.fillStyle = '#9cc0ea'; g.font = '700 26px ' + F.lab; g.fillText(HB.numFmt(('0' + (i + 1)).slice(-2)) + '  ·  ' + HB.ui('label.room').toUpperCase(), X, y);
      y += 74; g.fillStyle = '#eef3fa'; g.font = '400 ' + (fa ? 66 : 74) + 'px ' + F.disp;
      wrap(g, HB.L(p.title), maxW).slice(0, 2).forEach(function (ln) { g.fillText(ln, X, y); y += fa ? 84 : 80; });
      y += 4; g.fillStyle = '#b9c8db'; g.font = '500 28px ' + F.body;
      var meta = [HB.L(p.client), HB.numFmt(p.year), HB.L(p.role)].filter(Boolean);
      meta.forEach(function (ln) { wrap(g, ln, maxW).slice(0, 1).forEach(function (l2) { g.fillText(l2, X, y); y += 42; }); });
      y += 12; g.strokeStyle = 'rgba(170,196,228,.14)'; g.beginPath(); g.moveTo(54, y - 16); g.lineTo(970, y - 16); g.stroke();
      g.fillStyle = '#8597b0'; g.font = '400 26px ' + F.body; y += 24;
      wrap(g, HB.L(p.description), maxW).slice(0, 5).forEach(function (ln) { g.fillText(ln, X, y); y += 38; });
      g.fillStyle = '#9cc0ea'; g.font = '700 26px ' + F.lab; g.fillText(HB.ui('cta.view') + (fa ? '  ←' : '  →'), X, 722);
      return c;
    }
    function drawSign(p, i, canvas) {
      var c = canvas || document.createElement('canvas'); c.width = 1024; c.height = 256; var g = c.getContext('2d'), F = FONTS(), fa = HB.lang === 'fa';
      var bg = g.createLinearGradient(0, 0, 0, 256); bg.addColorStop(0, '#14223a'); bg.addColorStop(1, '#0a1322'); g.fillStyle = bg; g.fillRect(0, 0, 1024, 256);
      g.strokeStyle = '#9cc0ea'; g.lineWidth = 4; g.strokeRect(10, 10, 1004, 236);
      g.fillStyle = '#9cc0ea'; g.font = '400 120px ' + F.disp; g.textBaseline = 'middle'; g.direction = 'ltr'; g.textAlign = 'center'; g.fillText(HB.numFmt(('0' + (i + 1)).slice(-2)), 126, 134);
      g.strokeStyle = 'rgba(170,196,228,.25)'; g.lineWidth = 2; g.beginPath(); g.moveTo(236, 40); g.lineTo(236, 216); g.stroke();
      g.fillStyle = '#eef3fa'; g.direction = fa ? 'rtl' : 'ltr'; g.textAlign = 'center'; var t = HB.L(p.title), size = 74; g.font = '400 ' + size + 'px ' + F.disp;
      while (g.measureText(t).width > 740 && size > 34) { size -= 4; g.font = '400 ' + size + 'px ' + F.disp; }
      g.fillText(t, 630, 134); return c;
    }
    function placeholderCanvas(p, k) {
      var c = document.createElement('canvas'); c.width = 800; c.height = 1000; var g = c.getContext('2d'), F = FONTS();
      var bg = g.createRadialGradient(400, 0, 0, 400, 0, 900); bg.addColorStop(0, '#1b3150'); bg.addColorStop(.6, '#101b2f'); bg.addColorStop(1, '#0a1322'); g.fillStyle = bg; g.fillRect(0, 0, 800, 1000);
      g.strokeStyle = 'rgba(170,196,228,.2)'; g.lineWidth = 2; g.strokeRect(110, 140, 580, 720);
      g.fillStyle = 'rgba(199,220,245,.85)'; g.font = '400 300px ' + F.disp; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'ltr'; g.fillText(HB.L(p.title).charAt(0), 400, 470);
      g.fillStyle = '#8597b0'; g.font = '700 30px ' + F.lab; g.fillText(HB.ui('label.preview').toUpperCase(), 400, 800); return c;
    }

    var loader = new THREE.TextureLoader(); var texCache = {};
    function loadTex(path, cb) {
      var u = HB.img(path); if (texCache[u]) { texCache[u].then(cb); return; }
      texCache[u] = new Promise(function (res) { loader.load(u, function (t) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; res(t); }, undefined, function () { res(null); }); });
      texCache[u].then(cb);
    }

    function makeFrame(parent, p, roomIdx, imgIdx, imgPath, maxW, maxH, pos, ry) {
      var g = new THREE.Group(); g.position.set(pos[0], pos[1], pos[2]); g.rotation.y = ry; parent.add(g);
      var W = maxW * .78, H = maxH;
      var fm = new THREE.Mesh(new THREE.BoxGeometry(1, 1, .07), MAT.frame); fm.position.z = .035; g.add(fm);
      var matm = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), MAT.mat); matm.position.z = .072; g.add(matm);
      var pmat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .55, metalness: 0, emissive: 0xffffff, emissiveIntensity: .12 });
      var pic = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), pmat); pic.position.z = .075; g.add(pic);
      var wash = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .55 })); wash.position.z = .012; g.add(wash);
      var lamp = new THREE.Mesh(new THREE.BoxGeometry(1, .035, .09), MAT.lamp); g.add(lamp);
      var bracket = new THREE.Mesh(new THREE.BoxGeometry(.02, .02, .22), MAT.black); g.add(bracket);
      function fit(ar) {
        var w = W, h = w / ar; if (h > H) { h = H; w = h * ar; }
        var m = .09, fw = w + m * 2, fh = h + m * 2;
        fm.scale.set(fw + .06, fh + .06, 1); matm.scale.set(fw, fh, 1); pic.scale.set(w, h, 1); wash.scale.set(fw * 2.1, fh * 1.7, 1); wash.position.y = .1;
        lamp.scale.set(fw * .55, 1, 1); lamp.position.set(0, fh / 2 + .2, .16); bracket.position.set(0, fh / 2 + .12, .1);
        g.userData.h = fh; g.userData.w = fw;
      }
      fit(.8);
      var data = { type: 'frame', room: roomIdx, img: imgIdx, path: imgPath };
      pic.userData = data; fm.userData = data; matm.userData = data;
      clickables.push(pic, fm, matm);
      var ph = null;
      if (imgPath) {
        loadTex(imgPath, function (t) { if (!t) return; pmat.map = t; pmat.emissiveMap = t; pmat.needsUpdate = true; fit(t.image.width / t.image.height); });
      } else {
        var cv = placeholderCanvas(p, imgIdx), t2 = new THREE.CanvasTexture(cv); t2.colorSpace = THREE.SRGBColorSpace; t2.anisotropy = 8; pmat.map = t2; pmat.emissiveMap = t2; pmat.needsUpdate = true; fit(.8); data.dataURL = cv.toDataURL('image/jpeg', .8); data.ph = cv; data.tex = t2;
      }
      frames.push({ data: data, group: g, pmat: pmat });
      return g;
    }


    /* ── build: ground, side ranges, iwan ── */
    (function () { var g = new THREE.PlaneGeometry(HX * 2 + 14, Z0 - ZN + 12), uv = g.attributes.uv; for (var i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (HX * 2 + 14), uv.getY(i) * (Z0 - ZN + 12)); g.rotateX(-Math.PI / 2); mesh(g, MAT.floor, 0, 0, (Z0 + ZN) / 2 - 2, 0, world, true); })();
    var LEN = Z0 - ZN;
    [1, -1].forEach(function (s) {
      var side = new THREE.Group(); // local x runs along the courtyard, local +z faces it
      side.position.set(s * HX, 0, s > 0 ? ZN : Z0); side.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2; world.add(side);
      var opens = []; for (var k = 0; k < perSide; k++) { var zc = ZB - M / 2 - M * k; opens.push({ c: s > 0 ? zc - ZN : Z0 - zc, half: OPEN, sp: SPRING, k: k, zc: zc }); }
      opens.sort(function (a, b) { return a.c - b.c; }); archWall(LEN, WALL, opens, WT, MAT.plaster, side);
      box(LEN, .16, WT + .24, MAT.stone, LEN / 2, WALL + .08, -WT / 2, side);
      var x0 = 0; opens.concat([{ c: LEN + OPEN }]).forEach(function (o) { var x1 = o.c - OPEN; if (x1 - x0 > .1) { box(x1 - x0, .85, .07, MAT.stone, (x0 + x1) / 2, .425, .035, side); box(x1 - x0, .018, .085, MAT.brass, (x0 + x1) / 2, .86, .04, side); } x0 = o.c + OPEN; });
      opens.forEach(function (o) {
        var i = o.k * 2 + (s > 0 ? 0 : 1), p = projects[i], r = new THREE.Group(); r.position.set(o.c, 0, 0); side.add(r);
        vault(RH, SPRING, DEPTH, r, -WT); backWall(RH, SPRING, r, -WT - DEPTH + .01); ledArch(OPEN - .03, SPRING, -WT + .06, r);
        // inner reveal closes the step between opening and chamber
        var rev = shapeOf(archLine(0, RH + .02, SPRING)); rev.holes.push(new THREE.Path(archLine(0, OPEN, SPRING).map(function (q) { return new THREE.Vector2(q[0], q[1]); }))); mesh(new THREE.ShapeGeometry(rev), MAT.plaster, 0, 0, -WT - .005, 0, r);
        wash(5.2, 4.4, 0, 2.5, -WT - DEPTH + .03, .22, r); source(r, 0, 3.7, -WT - 2.2, 7.5, 8);
        if (!p) return;
        var zb = -WT - DEPTH + .05, im = p.images || [];
        makeFrame(r, p, i, 0, im[0] || '', 2.7, 2.35, [0, 1.95, zb], 0);
        if (im[1]) makeFrame(r, p, i, 1, im[1], 1.9, 1.8, [-RH + .03, 1.75, -WT - 2.6], Math.PI / 2);
        plaqueTexs[i] = signMesh(drawPlaque(p, i), 1.5, 1.125, r, RH - .04, 1.6, -WT - 2.6, -Math.PI / 2, { type: 'plaque', room: i });
        signTexs[i] = signMesh(drawSign(p, i), 1.12, .28, r, OPEN + 1.1, 1.72, .03, 0, { type: 'door', room: i });
        rooms[i] = { p: p, i: i, s: s, zc: o.zc };
        rects.push({ x0: s > 0 ? HX - .6 : -HX - WT - .6, x1: s > 0 ? HX + WT + .6 : -HX + .6, z0: o.zc - OPEN + .35, z1: o.zc + OPEN - .35 }, { x0: s > 0 ? HX + WT : -HX - WT - DEPTH + .8, x1: s > 0 ? HX + WT + DEPTH - .8 : -HX - WT, z0: o.zc - RH + .5, z1: o.zc + RH - .5, room: i });
      });
    });
    rects.unshift({ x0: -HX + .5, x1: HX - .5, z0: ZN + .3, z1: Z0 - .6 });

    // the great iwan: same arch, 1.6x. Tile appears only in its spandrels.
    var iw = new THREE.Group(); iw.position.set(0, 0, ZN); world.add(iw);
    var iwW = new THREE.Group(); iwW.position.x = -HX; iw.add(iwW); archWall(HX * 2, PISH, [{ c: HX, half: IH, sp: IS }], 1.1, MAT.plaster, iwW);
    (function () {
      var bx = IH + 1.05, top = IS + IH * .936 + .75, sh = shapeOf([[-bx + .3, IS], [-IH - .28, IS]].concat(ARCH.slice().reverse().map(function (q) { return [q[0] * (IH + .28), IS + q[1] * (IH + .28)]; }), [[bx - .3, IS], [bx - .3, top - .3], [-bx + .3, top - .3]]));
      mesh(new THREE.ExtrudeGeometry(sh, { depth: .05, bevelEnabled: false }), MAT.tile, 0, 0, 0, 0, iw);
      [[-bx + .15, top / 2, .14, top], [bx - .15, top / 2, .14, top], [0, top - .15, bx * 2 - .16, .14]].forEach(function (b) { box(b[2], b[3], .1, MAT.stone, b[0], b[1], .05, iw); });
      box(HX * 2 + .3, .2, 1.4, MAT.stone, 0, PISH + .1, -.55, iw);
      [-1, 1].forEach(function (s) { var w = HX - bx; box(w, .85, .07, MAT.stone, s * (bx + w / 2), .425, .035, iw); box(w, .018, .085, MAT.brass, s * (bx + w / 2), .86, .04, iw); });
    })();
    vault(IH, IS, ID, iw, -1.05); backWall(IH, IS, iw, -1.05 - ID + .01); ledArch(IH - .04, IS, -.4, iw, .026);
    wash(8, 7, 0, 4, -ID - 1, .25, iw); source(iw, 0, 5.4, -3.6, 17, 13);
    rects.push({ x0: -IH + .5, x1: IH - .5, z0: ZN - ID + .4, z1: ZN + .6, room: -2 });
    // entrance wall behind the visitor: the arch again, closed by a walnut door
    var en = new THREE.Group(); en.position.set(0, 0, Z0); en.rotation.y = Math.PI; world.add(en);
    var enW = new THREE.Group(); enW.position.x = -HX; en.add(enW); archWall(HX * 2, WALL, [{ c: HX, half: OPEN, sp: SPRING }], WT, MAT.plaster, enW);
    mesh(new THREE.ShapeGeometry(shapeOf(archLine(0, OPEN, SPRING))), MAT.walnut, 0, 0, -.55, 0, en); box(.03, 4.6, .04, MAT.brass, 0, 2.3, -.53, en); [-.35, .35].forEach(function (x) { mesh(new THREE.TorusGeometry(.11, .016, 8, 28), MAT.brass, x, 1.25, -.5, 0, en); });
    ledArch(OPEN - .03, SPRING, -.3, en); box(HX * 2, .16, WT + .24, MAT.stone, 0, WALL + .08, -WT / 2, en);

    /* pool: still water on the axis, doubling the iwan */
    var pl = POOL.z0 - POOL.z1, pz = (POOL.z0 + POOL.z1) / 2, water;
    [[POOL.x + .16, 1], [-POOL.x - .16, 1]].forEach(function (b) { box(.32, .2, pl + .64, MAT.stone, b[0], .1, pz); });
    [[POOL.z0 + .16], [POOL.z1 - .16]].forEach(function (b) { box(POOL.x * 2, .2, .32, MAT.stone, 0, .1, b[0]); });
    var wg = new THREE.PlaneGeometry(POOL.x * 2, pl);
    if (!coarse && X.Reflector) {
      var sh2 = { name: 'Howz', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, time: { value: 0 } },
        vertexShader: 'uniform mat4 textureMatrix; varying vec4 u; varying vec2 w; void main(){ u=textureMatrix*vec4(position,1.); w=(modelMatrix*vec4(position,1.)).xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: 'uniform vec3 color; uniform sampler2D tDiffuse; uniform float time; varying vec4 u; varying vec2 w; void main(){ vec2 n=vec2(sin(w.y*5.+time*.9+sin(w.x*4.+time*.5)*1.4),cos(w.x*6.-time*.7+w.y*3.))*.0032; vec4 q=u; q.xy+=n*q.w; vec3 c=texture2DProj(tDiffuse,q).rgb*color+vec3(.004,.02,.026); gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' };
      water = new X.Reflector(wg, { textureWidth: 768, textureHeight: 768, clipBias: .003, color: 0xb9c6c8, shader: sh2, multisample: 0 });
    } else water = new THREE.Mesh(wg, S({ color: 0x0d2f38, roughness: .06, metalness: .85 }));
    water.rotation.x = -Math.PI / 2; water.position.set(0, .13, pz); world.add(water);

    /* two cypresses at the far end of the water; the near end stays open */
    function cypress(x, z) {
      box(1.1, .42, 1.1, MAT.stone, x, .21, z); var pts = [], n = 90; for (var i = 0; i <= n; i++) { var t = i / n; pts.push(new THREE.Vector2(Math.max(.005, .42 * Math.pow(Math.sin(Math.PI * Math.min(1, t * .86 + .14)), .8)), t * 5)); }
      var g = new THREE.LatheGeometry(pts, 72), a = g.attributes.position; for (i = 0; i < a.count; i++) { var ang = Math.atan2(a.getZ(i), a.getX(i)), k = 1 + .07 * Math.sin(ang * 6 + a.getY(i) * 5) + .07 * Math.sin(ang * 11 - a.getY(i) * 17) + .06 * Math.sin(ang * 23 + a.getY(i) * 31); a.setXYZ(i, a.getX(i) * k, a.getY(i), a.getZ(i) * k); } g.computeVertexNormals();
      mesh(g, MAT.cypress, x, .42, z); cols.push({ x: x, z: z, r: .85 });
    }
    cypress(-3.1, POOL.z1 + .4); cypress(3.1, POOL.z1 + .4);

    /* a working studio: one cinema camera on the axis, two soft lights flanking the iwan */
    (function () {
      var g = new THREE.Group(), z = POOL.z1 - 2.3; g.position.set(0, 0, z); world.add(g);
      for (var i = 0; i < 3; i++) { var a = i * Math.PI * 2 / 3 + .5, l = cyl(.022, .016, 1.42, 8, MAT.dark, Math.sin(a) * .27, .66, Math.cos(a) * .27, g); l.rotation.set(-Math.cos(a) * .39, 0, Math.sin(a) * .39); }
      cyl(.09, .07, .1, 16, MAT.brass, 0, 1.36, 0, g); var h = new THREE.Group(); h.position.y = 1.53; g.add(h);
      mesh(new X.RoundedBoxGeometry(.2, .22, .34, 3, .03), MAT.dark, 0, 0, .04, 0, h); var ln = cyl(.075, .085, .26, 28, MAT.dark, 0, .01, -.24, h); ln.rotation.x = Math.PI / 2; [-.18, -.3].forEach(function (q) { mesh(new THREE.TorusGeometry(.081, .007, 8, 32), MAT.brass, 0, .01, q, 0, h); });
      mesh(new THREE.CircleGeometry(.068, 28), MAT.glass, 0, .01, -.372, Math.PI, h); box(.24, .15, .06, MAT.dark, 0, .02, -.41, h).scale.set(1, 1, .6); box(.03, .03, .3, MAT.dark, 0, .17, .02, h); box(.17, .11, .02, MAT.dark, -.18, .13, .1, h); cols.push({ x: 0, z: z, r: .65 });
      [-1, 1].forEach(function (s) { var q = new THREE.Group(); q.position.set(s * 5.9, 0, ZN + 1.7); q.rotation.y = -s * .75; world.add(q); cyl(.02, .024, 2.5, 8, MAT.dark, 0, 1.25, 0, q); cyl(.32, .36, .03, 28, MAT.dark, 0, .015, 0, q); var d = cyl(.52, .12, .42, 8, MAT.dark, 0, 2.6, .2, q); d.rotation.x = Math.PI / 2 - .12; mesh(new THREE.CircleGeometry(.49, 8), MAT.lamp, 0, 2.575, .415, 0, q, true).rotation.x = .12; cols.push({ x: s * 5.9, z: ZN + 1.7, r: .5 }); });
    })();

    /* the store: every product that is for sale stands on its own plinth inside the iwan */
    var tools = ((HB.content.tools || {}).items || []).filter(function (t) { return t.status === 'available' && +t.price > 0; }).slice(0, 5), toolTex = [];
    function drawTool(t, c) {
      c = c || document.createElement('canvas'); c.width = 640; c.height = 860; var g = c.getContext('2d'), F = FONTS(), fa = HB.lang === 'fa', b = g.createLinearGradient(0, 0, 640, 860), hue = t.hue == null ? 38 : t.hue; b.addColorStop(0, 'hsl(' + hue + ',34%,19%)'); b.addColorStop(1, '#0a1322'); g.fillStyle = b; g.fillRect(0, 0, 640, 860);
      g.strokeStyle = 'rgba(233,196,130,.7)'; g.lineWidth = 3; g.beginPath(); archLine(320, 200, 330).forEach(function (q, i) { g[i ? 'lineTo' : 'moveTo'](q[0], 590 - q[1]); }); g.stroke();
      var im = t._im; if (im) { g.save(); g.clip(); var k = Math.max(400 / im.width, 540 / im.height); g.drawImage(im, 320 - im.width * k / 2, 330 - im.height * k / 2, im.width * k, im.height * k); g.restore(); g.stroke(); }
      g.textAlign = 'center'; g.direction = fa ? 'rtl' : 'ltr'; g.fillStyle = '#eef3fa'; g.font = '400 46px ' + F.disp; var y = 666; wrap(g, HB.L(t.name), 560).slice(0, 2).forEach(function (l) { g.fillText(l, 320, y); y += 58; });
      g.fillStyle = '#f0b769'; g.font = '700 32px ' + F.body; g.fillText(fa ? HB.numFmt((+t.price).toLocaleString('en-US')) + ' تومان' : '$' + t.priceUsd, 320, 812); return c;
    }
    tools.forEach(function (t, i) {
      var x = (i - (tools.length - 1) / 2) * Math.min(2.2, 6.4 / tools.length), z = -5.4 - (Math.abs(i - (tools.length - 1) / 2) < .1 ? .7 : 0), w = 1.12;
      box(.95, .8, .5, MAT.stone, x, .4, z, iw); box(.97, .02, .52, MAT.brass, x, .81, z, iw); var s = signMesh(drawTool(t), w, w * 860 / 640, iw, x, 1.68, z + .02, 0, { type: 'tool', id: t.id }); box(w + .06, w * 860 / 640 + .06, .05, MAT.brass, x, 1.68, z - .012, iw); s.t = t; toolTex.push(s); cols.push({ x: x, z: ZN + z, r: .75 });
      var src = t.poster || t.image; if (src) { var im = new Image(); im.crossOrigin = 'anonymous'; im.onload = function () { t._im = im; drawTool(t, s.canvas); s.tex.needsUpdate = true; }; im.src = HB.img(src); }
    });
    var bigSigns = [];
    function makeBigSigns() { bigSigns.forEach(function (m) { iw.remove(m); m.material.map.dispose(); }); var t = ctex(1024, 200, function (g, w, h) { g.fillStyle = '#5a3a1c'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '400 130px "Yekan Bakh",Georgia,serif'; g.fillText('HB Studio', w / 2, h / 2); }, true); var m = mesh(new THREE.PlaneGeometry(4.2, .82), new THREE.MeshBasicMaterial({ map: t, transparent: true, fog: false }), 0, 4.5, -ID - .95, 0, iw, true); bigSigns = [m]; toolTex.forEach(function (s) { drawTool(s.t, s.canvas); s.tex.needsUpdate = true; }); }

    // walls stop clicks from passing through to the floor behind them
    world.traverse(function (o) { if (o.isMesh && o.material === MAT.plaster) blockers.push(o); });

    /* ── light pool: only the chambers near the visitor cost anything ── */
    var pool = []; for (var li = 0; li < Math.min(sources.length, coarse ? 4 : 9); li++) { var pt = new THREE.PointLight(0xffd9b0, 0, 8, 1.7); scene.add(pt); pool.push({ l: pt, s: null, k: 0 }); }
    function lightsUpdate(dt, force) {
      var near = sources.slice().sort(function (a, b) { return a.p.distanceToSquared(camera.position) - b.p.distanceToSquared(camera.position); }).slice(0, pool.length), used = pool.map(function (q) { return q.s; });
      pool.forEach(function (q) { var keep = q.s && near.indexOf(q.s) >= 0; if (!keep) { q.k -= dt * 3; if (q.k <= 0 || force) { q.k = force ? 1 : 0; q.s = near.filter(function (s) { return used.indexOf(s) < 0; })[0] || null; used.push(q.s); if (q.s) { q.l.position.copy(q.s.p); q.l.distance = q.s.d; } } } else q.k = Math.min(1, q.k + dt * 1.6); q.l.intensity = q.s ? q.s.i * Math.max(0, q.k) : 0; });
    }

    /* ── movement ── */
    var P = { x: 0, z: Z0 - 2, yaw: 0, pitch: .03, vx: 0, vz: 0 }, keys = {}, path = null, modal = false, locked = false, drag = null, lastT = performance.now(), curRoom = -1;
    function inPool(x, z, m) { return Math.abs(x) < POOL.x + m && z < POOL.z0 + m && z > POOL.z1 - m; }
    function inRect(x, z) { if (inPool(x, z, .6)) return false; return rects.some(function (r) { return x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1; }); }
    function free(x, z) { return inRect(x, z) && !cols.some(function (c) { return Math.hypot(x - c.x, z - c.z) < c.r; }); }
    function tryMove(nx, nz) { if (free(nx, nz)) { P.x = nx; P.z = nz; } else if (free(nx, P.z)) P.x = nx; else if (free(P.x, nz)) P.z = nz; }
    function regionOf(x, z) { for (var i = 1; i < rects.length; i++) { var r = rects[i]; if (r.room != null && x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1 - (r.room === -2 ? .6 : 0)) return r.room; } return -1; }
    function wrapAngle(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
    var LANE = 5;
    function doorOf(rg) { return rg === -2 ? [0, ZN + 1.4] : [rooms[rg].s * LANE, rooms[rg].zc]; }
    function routeTo(tx, tz, yaw) {
      var a = regionOf(P.x, P.z), b = regionOf(tx, tz), pts = [], cur = [P.x, P.z];
      function go(p) { pts.push(p); cur = p; }
      if (a !== b && a !== -1) go(doorOf(a));
      var goal = (b !== a && b !== -1) ? doorOf(b) : [tx, tz];
      if (a !== b || a === -1) { // stay on the walks beside the water, cross only at its two ends
        var top = POOL.z0 + 2.2, bot = POOL.z1 - 1.25, far = function (p) { return p[1] < top && p[1] > bot; };
        if (cur[0] * goal[0] <= 0 && (far(cur) || far(goal) || (cur[1] - top) * (goal[1] - top) < 0)) {
          var c = (far(cur) && far(goal)) ? (Math.abs(cur[1] - top) + Math.abs(goal[1] - top) < Math.abs(cur[1] - bot) + Math.abs(goal[1] - bot) ? top : bot) : (Math.max(cur[1], goal[1]) >= top ? top : bot), s0 = cur[0] < 0 ? -1 : 1, s1 = goal[0] < 0 ? -1 : 1;
          if (far(cur)) go([s0 * LANE, cur[1]]), go([s0 * LANE, c]); else if (!far(goal)) go([(goal[0] ? s1 : s0) * LANE, cur[1]]);
          if (far(goal)) go([s1 * LANE, c]), go([s1 * LANE, goal[1]]); else if (cur[1] > top || goal[1] > top) go([pts.length ? cur[0] : s1 * LANE, goal[1]]);
        }
        go(goal);
      }
      if (b !== a && b !== -1 || a === b && a !== -1) go([tx, tz]);
      path = { pts: pts, i: 0, yaw: yaw }; P._ty = null;
    }
    function gotoRoom(i) { if (i === -2) return routeTo(0, ZN - 1.4, 0); var r = rooms[i]; if (r) routeTo(r.s * (HX + WT + .7), r.zc, -r.s * Math.PI / 2); }
    function gotoHall() { routeTo(0, Z0 - 2, 0); }
    function update(dt) {
      var fwd = 0, str = 0, turn = 0;
      if (!modal) {
        if (keys.KeyW || keys.ArrowUp) fwd += 1; if (keys.KeyS || keys.ArrowDown) fwd -= 1;
        if (keys.KeyD) str += 1; if (keys.KeyA) str -= 1;
        if (keys.ArrowLeft) turn += 1; if (keys.ArrowRight) turn -= 1;
        P.yaw += turn * 1.9 * dt;
      }
      if ((fwd || str || turn) && path) path = null;
      if (path) {
        var tgt = path.pts[path.i], dx = tgt[0] - P.x, dz = tgt[1] - P.z, d = Math.hypot(dx, dz);
        if (d < .12) { path.i++; if (path.i >= path.pts.length) { var fy = path.yaw; path = null; if (fy != null) { P._ty = fy; } } }
        else {
          var sp = Math.min(d / dt, 4.2), want = Math.atan2(-dx, -dz); P.yaw += wrapAngle(want - P.yaw) * Math.min(1, dt * 3.2);
          var nx = P.x + dx / d * sp * dt, nz = P.z + dz / d * sp * dt; var ox = P.x, oz = P.z; tryMove(nx, nz); if (Math.hypot(P.x - ox, P.z - oz) < sp * dt * .2) path = null;
        }
      } else if (P._ty != null) { P.yaw += wrapAngle(P._ty - P.yaw) * Math.min(1, dt * 4); if (Math.abs(wrapAngle(P._ty - P.yaw)) < .01) P._ty = null; }
      var tvx = 0, tvz = 0; if (!modal && (fwd || str)) {
        var l = Math.hypot(fwd, str) || 1, sp2 = keys.ShiftLeft ? 5.4 : 3.3, fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
        tvx = (fx * fwd + rx * str) / l * sp2; tvz = (fz * fwd + rz * str) / l * sp2;
      }
      var ea = 1 - Math.exp(-dt * 8); P.vx += (tvx - P.vx) * ea; P.vz += (tvz - P.vz) * ea; // walk eases in and out
      if (Math.abs(P.vx) + Math.abs(P.vz) > .01) tryMove(P.x + P.vx * dt, P.z + P.vz * dt);
      var rg = regionOf(P.x, P.z); if (rg !== curRoom) { curRoom = rg; setNav(rg); }
    }
    function setNav(rg) {
      var el = $('#hud-room'); if (!el) return;
      var name = rg >= 0 ? HB.L(rooms[rg].p.title) : HB.ui(rg === -2 ? 'nav.tools' : 'studio.hall');
      el.innerHTML = '<small>' + (rg >= 0 ? HB.esc(HB.ui('label.room') + ' ' + HB.numFmt(('0' + (rg + 1)).slice(-2))) : HB.esc(HB.ui('label.rooms'))) + '</small>' + HB.esc(name);
      HB.$$('#room-nav button').forEach(function (b) { b.classList.toggle('on', +b.getAttribute('data-r') === rg); });
    }
    function buildNav() {
      var nav = $('#room-nav'); if (!nav) return;
      nav.innerHTML = '<button type="button" data-r="-1">' + HB.esc(HB.ui('studio.hall')) + '</button>' + (tools.length ? '<button type="button" data-r="-2">' + HB.esc(HB.ui('nav.tools')) + '</button>' : '') + rooms.map(function (r) { return '<button type="button" data-r="' + r.i + '">' + HB.esc(HB.numFmt(('0' + (r.i + 1)).slice(-2)) + ' ' + HB.L(r.p.title)) + '</button>'; }).join('');
      nav.onclick = function (e) { var b = e.target.closest('button'); if (!b) return; var r = +b.getAttribute('data-r'); dismissEnter(true); if (r === -1) gotoHall(); else gotoRoom(r); };
    }
    buildNav();

    /* ── input ── */
    var ray = new THREE.Raycaster(), V2 = new THREE.Vector2(), floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    function pick(clientX, clientY, center) {
      var r = canvas.getBoundingClientRect(); V2.set(center ? 0 : ((clientX - r.left) / r.width) * 2 - 1, center ? 0 : -((clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(V2, camera);
      var hits = ray.intersectObjects(clickables.concat(blockers), false), h = hits[0];
      if (h && h.object.userData && h.object.userData.type) return h.object.userData;
      var fp = new THREE.Vector3(), onFloor = ray.ray.intersectPlane(floorPlane, fp);
      if (onFloor && (!h || camera.position.distanceTo(fp) < h.distance) && fp.distanceTo(camera.position) < 40) return { type: 'floor', pt: fp };
      return null;
    }
    function activate(u, ev) {
      if (!u) return;
      if (u.type === 'tool') { location.href = HB.pageUrl('product.html') + '?id=' + encodeURIComponent(u.id); return; }
      var rm = rooms[u.room];
      if (u.type === 'frame') {
        var p = rm.p, items;
        if (u.path) items = (p.images || []).map(function (s) { return { src: s, title: HB.L(p.title), caption: HB.L(p.client) + ' · ' + HB.numFmt(p.year) }; });
        else items = [{ src: u.dataURL, title: HB.L(p.title), caption: HB.L(p.summary) }];
        modal = true; unlock(); HB.openLightbox(items, u.path ? Math.min(u.img, items.length - 1) : 0);
      } else if (u.type === 'plaque') { location.href = HB.pageUrl('project.html') + '?id=' + encodeURIComponent(rm.p.id); }
      else if (u.type === 'door') { gotoRoom(u.room); }
      else if (u.type === 'floor') {
        var tx = u.pt.x, tz = u.pt.z; if (!inRect(tx, tz)) { // snap to nearest walkable point
          var best = null, bd = 1e9; rects.forEach(function (r) { var cx = Math.max(r.x0, Math.min(r.x1, tx)), cz = Math.max(r.z0, Math.min(r.z1, tz)), d = Math.hypot(cx - tx, cz - tz); if (d < bd) { bd = d; best = [cx, cz]; } }); if (!best || bd > 6) return; tx = best[0]; tz = best[1];
        }
        routeTo(tx, tz, null);
      }
    }
    document.addEventListener('hb:lightbox', function (e) { modal = !!e.detail; if (!modal) { lastT = performance.now(); } });
    window.addEventListener('keydown', function (e) {
      if (modal || document.body.classList.contains('list-mode')) return; var t = e.target; if (t && /INPUT|TEXTAREA|SELECT/.test(t.tagName)) return;
      if (/^(KeyW|KeyA|KeyS|KeyD|ShiftLeft|ArrowUp|ArrowDown|ArrowLeft|ArrowRight)$/.test(e.code)) {
        var arrow = e.code.indexOf('Arrow') === 0;
        if (arrow && !shellFocus && !locked && !shell.contains(document.activeElement)) return;
        keys[e.code] = true; if (arrow) e.preventDefault();
      }
    });
    var shellFocus = false;
    shell.addEventListener('pointerenter', function () { shellFocus = true; }); shell.addEventListener('pointerleave', function () { shellFocus = false; });
    window.addEventListener('keyup', function (e) { keys[e.code] = false; });
    window.addEventListener('blur', function () { keys = {}; });

    function lock() { if (coarse || !canvas.requestPointerLock) return; try { var p = canvas.requestPointerLock(); if (p && p.catch) p.catch(function () {}); } catch (e) {} }
    function unlock() { if (document.pointerLockElement === canvas) document.exitPointerLock(); }
    document.addEventListener('pointerlockchange', function () { locked = document.pointerLockElement === canvas; var x = $('#cross'); if (x) x.classList.toggle('on', locked); var b = $('#btn-unlock'); if (b) b.hidden = !locked; });
    var down = null;
    canvas.addEventListener('pointerdown', function (e) { if (modal) return; down = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 }; drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; try { canvas.setPointerCapture(e.pointerId); } catch (er) {} });
    canvas.addEventListener('pointermove', function (e) {
      if (modal) return;
      if (locked) { P.yaw -= e.movementX * .0022; P.pitch = Math.max(-1.2, Math.min(1.2, P.pitch - e.movementY * .0022)); if (down) down.moved += Math.abs(e.movementX) + Math.abs(e.movementY); return; }
      if (drag && e.pointerId === drag.id) { var dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; var k = coarse ? .0032 : .0026; P.yaw += dx * k; P.pitch = Math.max(-1.2, Math.min(1.2, P.pitch + dy * k)); if (down) down.moved += Math.abs(dx) + Math.abs(dy); if (path) path = null; P._ty = null; }
      else if (!coarse) { var u = pick(e.clientX, e.clientY, false); canvas.style.cursor = u && u.type !== 'floor' ? 'pointer' : (u ? 'pointer' : 'default'); }
    });
    function end(e) { if (!down) return; var d = down; down = null; drag = null; try { canvas.releasePointerCapture(e.pointerId); } catch (er) {} if (modal) return; if (d.moved < 7 && performance.now() - d.t < 450) { activate(pick(e.clientX, e.clientY, locked), e); } }
    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', function () { down = null; drag = null; });
    var enter = $('#enter');
    function dismissEnter(noLock) { if (!enter || enter.hidden) return; enter.hidden = true; P.yaw = 0; P.pitch = .03; if (noLock === true) return; lock(); if (!reduce) routeTo(0, POOL.z0 + 2.4, 0); canvas.focus && canvas.focus(); }
    var eb = $('#btn-enter'); if (eb) eb.addEventListener('click', function () { dismissEnter(); });
    var ub = $('#btn-unlock'); if (ub) ub.addEventListener('click', unlock);

    /* ── lang + resize + loop ── */
    function refreshText() {
      plaqueTexs.forEach(function (o, i) { drawPlaque(projects[i], i, o.canvas); o.tex.needsUpdate = true; });
      signTexs.forEach(function (o, i) { drawSign(projects[i], i, o.canvas); o.tex.needsUpdate = true; });
      frames.forEach(function (f) { if (f.data.ph) { var p = projects[f.data.room], cv = placeholderCanvas(p, f.data.img); f.data.ph.getContext('2d').drawImage(cv, 0, 0); f.data.tex.needsUpdate = true; f.data.dataURL = f.data.ph.toDataURL('image/jpeg', .8); } });
      makeBigSigns(); buildNav(); setNav(curRoom);
      var eb2 = $('#btn-enter'); if (eb2) eb2.textContent = HB.ui(coarse ? 'studio.enterTouch' : 'studio.enter');
      var hh = $('#hud-help'); if (hh) hh.textContent = HB.ui(coarse ? 'studio.helpTouch' : 'studio.helpDesk');
    }
    document.addEventListener('hb:lang', function () { var go = function () { refreshText(); }; if (document.fonts && document.fonts.load) { Promise.all([document.fonts.load('40px "Yekan Bakh"'), document.fonts.load('24px "Dana"'), document.fonts.load('40px "Yekan Bakh"'), document.fonts.load('700 24px "Dana"')]).then(go, go); } else go(); });
    function resize() { var w = shell.clientWidth, h = shell.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 80 : 60; if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); } camera.updateProjectionMatrix(); }
    var composer = null;
    if (!coarse) { // soft bloom for the concealed light lines; phones render straight to screen
      composer = new X.EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
      composer.addPass(new X.RenderPass(scene, camera)); composer.addPass(new X.UnrealBloomPass(new THREE.Vector2(256, 256), .22, .7, .92)); composer.addPass(new X.OutputPass());
    }
    resize(); new ResizeObserver(resize).observe(shell);
    var slow = 0, tier = 0, vis = true;
    new IntersectionObserver(function (es) { vis = es[0].isIntersecting; }).observe(shell);
    function frameLoop(now) {
      requestAnimationFrame(frameLoop); var dt = Math.min(.05, (now - lastT) / 1000); lastT = now;
      if (!vis || document.hidden || body.classList.contains('list-mode')) return;
      update(dt); lightsUpdate(dt, false); camera.position.set(P.x, EYE + (path ? Math.sin(now * .012) * .012 : 0), P.z); camera.rotation.set(P.pitch, P.yaw, 0);
      if (enter && !enter.hidden && !reduce) { camera.position.set(Math.sin(now * .00012) * 1.1, 2.1 + Math.sin(now * .00017) * .25, Z0 - 1.6); camera.rotation.set(.04, Math.sin(now * .0001) * .07, 0); }
      if (water.material.uniforms && !reduce) water.material.uniforms.time.value = now / 1000;
      if (composer) composer.render(); else renderer.render(scene, camera);
      // slow GPU: first drop resolution, then bloom, so walking stays smooth
      if (dt > .036) slow++; else slow = Math.max(0, slow - 2);
      if (slow > 70 && tier < 2) { slow = 0; tier++; if (tier === 1) renderer.setPixelRatio(1); else composer = null; resize(); }
    }
    // wait for fonts so plaques/signs are drawn with the real faces, then show the studio
    var ready = function () { renderer.shadowMap.needsUpdate = true; camera.position.set(P.x, EYE, P.z); lightsUpdate(1, true); refreshText(); var l = $('#loading'); if (l) l.classList.add('done'); requestAnimationFrame(frameLoop); setNav(-1); };
    if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('40px "Yekan Bakh"'), document.fonts.load('700 24px "Dana"'), document.fonts.load('40px "Yekan Bakh"'), document.fonts.load('24px "Dana"')]).then(ready, ready); else ready();
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); toList(HB.ui('studio.nogl')); });
    var out = { resize: resize, unlock: unlock, goto: gotoRoom, hall: gotoHall, state: function () { return { x: P.x, z: P.z, yaw: P.yaw, room: curRoom, rooms: rooms.length, frames: frames.length, modal: modal }; }, teleport: function (x, z, yaw, pitch) { P.x = x; P.z = z; P.yaw = yaw; P.pitch = pitch || 0; path = null; }, rooms: rooms, frames: frames, pick: pick, activate: activate, camera: camera, renderer: renderer };
    window.__studio = out; return out;
  }
})();
