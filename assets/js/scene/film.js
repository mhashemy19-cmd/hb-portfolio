// Home page film: scroll position is the timeline. The page stays normal HTML; this only paints the sticky stage behind it.
import * as THREE from 'three';
import { buildCamera } from './camera.js'; import { buildSet } from './set.js'; import { workList, makeFrame, open } from './items.js';
const HB = window.HB, film = document.getElementById('film'), canvas = document.getElementById('film-canvas'), stage = canvas.parentElement, tip = document.getElementById('tip'), reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, coarse = matchMedia('(pointer: coarse)').matches;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = x => (x = clamp(x), x * x * x * (x * (6 * x - 15) + 10)), seg = (x, a, b) => clamp((x - a) / (b - a));
HB.onReady(() => start().catch(e => { console.warn('[hb] 3D film unavailable:', e.message); film.classList.add('nogl'); }));
async function start() {
  if (HB.failed) throw new Error('no content');
  await Promise.race([Promise.all([document.fonts.load('850 40px "Yekan Bakh"', 'اب'), document.fonts.load('600 40px "Yekan Bakh"', 'Ab')]), new Promise(r => setTimeout(r, 2500))]);
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, stencil: true, powerPreference: 'high-performance' }); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.12; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.autoClear = false;
  const scene = new THREE.Scene(), C = new THREE.PerspectiveCamera(32, 1, .02, 40);
  { const e = new THREE.Scene(); e.background = new THREE.Color(0x0a1120); const b = (w, h, x, y, z, c, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); }; b(7, 3, 0, 6, 1, 0xffffff, 6); b(1.6, 6, -6, 1, 2.5, 0xd9e8ff, 6); b(1, 6, 6, 1, 1.5, 0x6ea2e6, 9); b(6, 1, 0, 1.5, -6, 0xaaccff, 6); b(1.4, 1.4, 3, 3.5, 6, 0xffffff, 4); b(8, .5, 0, -2.5, 6, 0x4f7db5, 2.5); const pm = new THREE.PMREMGenerator(R); scene.environment = pm.fromScene(e, .015).texture; pm.dispose(); }
  const key = new THREE.DirectionalLight(0xffffff, 2.5); key.position.set(-2.5, 4, 3.5); key.castShadow = true; key.shadow.mapSize.setScalar(coarse ? 1024 : 2048); Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2 }); key.shadow.bias = -.0005; key.shadow.normalBias = .01; const rim = new THREE.DirectionalLight(0x6fa8ff, 2.6), fill = new THREE.DirectionalLight(0xdce9ff, 1.1); rim.position.set(3, 2, -3); fill.position.set(2.5, .6, 4); const back = new THREE.DirectionalLight(0xc9ddff, 1.5); back.position.set(-2, 1.6, 4.5); scene.add(back, key, rim, fill, new THREE.HemisphereLight(0xbfd6ff, 0x2c4263, 1.1));

  // monitor picture: uploaded video if there is one, otherwise the virtual set
  const rt = new THREE.WebGLRenderTarget(960, 604, { type: THREE.HalfFloatType, samples: coarse ? 0 : 4 }), cam = buildCamera(rt.texture), parts = cam.parts; parts.screen.material.toneMapped = true; scene.add(cam);
  const set = buildSet(cam, scene.environment), reel = HB.content.home.reel || {}; let video;
  if (reel.video) { video = document.createElement('video'); Object.assign(video, { src: HB.img(reel.video), muted: true, loop: true, playsInline: true, crossOrigin: 'anonymous', preload: 'metadata' }); video.addEventListener('loadeddata', () => { const t = new THREE.VideoTexture(video), a = video.videoWidth / video.videoHeight, b = .73 / .46; t.colorSpace = THREE.SRGBColorSpace; if (a < b) { t.repeat.y = a / b; t.offset.y = (1 - a / b) / 2; } else { t.repeat.x = b / a; t.offset.x = (1 - b / a) / 2; } for (const m of [parts.screen.material, endPlane.material]) { m.map = t; m.toneMapped = false; m.needsUpdate = true; } dirty = 2; }, { once: true }); }

  // the lens interior is its own scene, seen through a stencil written by the front element, so the camera can really pass through the glass
  const LZ = .292 + .9, inside = new THREE.Scene(), tube = new THREE.Group(), st = { stencilWrite: true, stencilRef: 1, stencilFunc: THREE.EqualStencilFunc }; inside.add(tube); inside.environment = scene.environment;
  const glass = parts.glass.material; Object.assign(glass, { stencilWrite: true, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp });
  let shown = -1, fade = 0, mats = [];
  const items = workList(), GAP = .92, LEN = .9 + items.length * GAP + .9;
  { const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'), l = g.createLinearGradient(0, 0, 0, 256); l.addColorStop(0, '#26476f'); l.addColorStop(.45, '#111d33'); l.addColorStop(1, '#080e1a'); g.fillStyle = l; g.fillRect(0, 0, 4, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const w = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, LEN + 2, 48, 1, true), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, toneMapped: false, ...st })); w.rotation.x = -Math.PI / 2; w.position.z = -LEN / 2; tube.add(w); }
  const ringM = new THREE.MeshStandardMaterial({ color: 0x3b4d66, roughness: .25, metalness: .95, ...st }); for (let i = 0; i < items.length + 1; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(.86, .018 + (i % 3) * .008, 12, 96), ringM); r.position.z = -.5 - i * GAP; tube.add(r); } inside.add(new THREE.HemisphereLight(0xcfe2ff, 0x1c3252, 2));
  { const n = 260, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = .25 + Math.random() * .7; p.set([Math.cos(a) * r, Math.sin(a) * r, -Math.random() * LEN], i * 3); } const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), l = g.createRadialGradient(32, 32, 0, 32, 32, 32); l.addColorStop(0, 'rgba(210,230,255,.9)'); l.addColorStop(.7, 'rgba(160,200,245,.35)'); l.addColorStop(1, 'rgba(160,200,245,0)'); g.fillStyle = l; g.fillRect(0, 0, 64, 64); const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(p, 3)); tube.add(new THREE.Points(q, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: .022, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .5, ...st }))); }
  const endPlane = new THREE.Mesh(new THREE.PlaneGeometry(.73, .46), new THREE.MeshBasicMaterial({ map: rt.texture, ...st })); endPlane.position.z = -LEN; tube.add(endPlane);
  const frames = await Promise.all(items.map(it => makeFrame(it, .46, st))); frames.forEach((f, i) => { f.position.z = -.95 - i * GAP; tube.add(f); });

  { const cap = new THREE.Mesh(new THREE.CircleGeometry(1.15, 48), new THREE.MeshBasicMaterial({ color: 0x0d182b, toneMapped: false, ...st })); cap.position.z = -LEN - .02; tube.add(cap); const u = new Set(); tube.traverse(o => o.material && u.add(o.material)); mats = [...u]; mats.forEach(m => { m.userData.o = m.opacity; m.transparent = true; }); }

  // [rotX, rotY], point of the camera held in the middle of the frame, distance, sideways shift
  const O = [0, 0, 0], K = [
    { r: [.2, .55], c: [.02, 0, .45], d: 4.5, s: .21 }, { r: [.03, .16], c: [.1, 0, LZ], d: 2.05, s: .2 }, { r: [0, 0], c: [.1, 0, LZ], d: .7, s: 0 },
    { r: [.1, 3.3], c: [.52, -.02, -.2], d: 4.7, s: .21, screen: 1 }, { r: [.2, 2.12], c: [-.1, .02, .1], d: 4.5, s: .23, door: 1, card: 1 }, { r: [1.12, Math.PI], c: [.02, .05, .32], d: 4.5, s: .22 }, { r: [.34, 5.9], c: [.05, 0, .4], d: 4.4, s: .21, rec: 1 }];
  const shots = [...film.querySelectorAll('.shot')], inner = shots.map(s => s.firstElementChild); let W = 1, H = 1, portrait = false, top = [], hgt = [], far = 1, cover = 1, q = 1, dirty = 2, cur = -1, target = 0, on = true, last = 0, mode = 0, busy = 0, slow = 0;
  const v = new THREE.Vector3(), th = () => Math.tan(C.fov * Math.PI / 360);
  function size() { W = stage.clientWidth; H = stage.clientHeight; portrait = matchMedia('(max-aspect-ratio: 1/1)').matches; C.fov = portrait ? 40 : 32; C.aspect = W / H; far = Math.max(1, (portrait ? .245 : .47) / (th() * C.aspect)); cover = Math.min(.23 / th(), .365 / (th() * C.aspect)) * .97; R.setPixelRatio(Math.min(devicePixelRatio, coarse ? 1.75 : 2) * q); R.setSize(W, H, false); const o = film.getBoundingClientRect().top; shots.forEach((s, i) => { const b = s.getBoundingClientRect(); top[i] = b.top - o; hgt[i] = b.height; }); frames.forEach((f, i) => { const a = i * 2.4 + .6, half = th() * 1.25, x = Math.cos(a) * (HB.lang === 'fa' ? -1 : 1) * Math.min(.47, half * C.aspect * .62), y = Math.sin(a) * .16 + (portrait ? .07 : 0); f.position.x = x; f.position.y = y; f.scale.setScalar(portrait ? .62 : 1); f.rotation.y = -x * .7; }); read(); dirty = 2; }
  function read() { const y = -film.getBoundingClientRect().top; let i = shots.length - 1; while (i > 0 && y < top[i]) i--; target = i + clamp((y - top[i]) / hgt[i], 0, .9999); on = y < film.offsetHeight - 4; inner.forEach((e, n) => { const t = (top[n] - y) / H, b = (top[n] + hgt[n] - y) / H; let o = n ? 1 - clamp((t - .12) / .5) : 1; if (n < shots.length - 1) o = Math.min(o, clamp((b - .62) / .38)); if (n === 2) o = Math.min(o, 1 - seg(target, 2.16, 2.26)); e.style.opacity = o.toFixed(3); e.style.visibility = o < .02 ? 'hidden' : ''; }); dirty = 1; }
  function apply(a, b, t) { const m = n => lerp(a[n] || 0, b[n] || 0, t); cam.pose({ screen: m('screen'), door: m('door'), card: m('card'), rec: m('rec') }); cam.rotation.set(lerp(a.r[0], b.r[0], t), lerp(a.r[1], b.r[1], t), 0); v.set(...[0, 1, 2].map(i => lerp(a.c[i], b.c[i], t))).applyEuler(cam.rotation); cam.position.copy(v).negate(); return m; }
  function view(d, s) { C.position.set(0, 0, d); C.near = d < 1.6 ? .02 : .1; const dir = HB.lang === 'fa' ? 1 : -1; if (portrait) C.setViewOffset(W, H, 0, H * .19 * s / .24, W, H); else C.setViewOffset(W, H, dir * W * s, 0, W, H); }
  function pose(u, time) {
    mode = 0; fade = 0; const i = Math.min(6, Math.floor(u)), p = u - i, idle = reduce ? 0 : 1;
    if (i === 2) { const go = p * (1 - .0), trav = lerp(K[2].d, -(LEN - cover), go < .12 ? ease(go / .12) * .055 : .055 + .945 * (1 - Math.pow(1 - seg(go, .12, 1), 1.25))); apply(K[2], K[2], 0); view(trav, 0); mode = trav > .1 ? 1 : 2; fade = 1; }
    else if (i === 3 && p < .42) { const t = ease(p / .42), a = { r: [0, Math.PI], c: [.2, -.05, -.3405] }; apply(a, K[3], t); view(lerp(cover, K[3].d * far, Math.pow(t, 1.4)), K[3].s * t); }
    else { const a = K[i], b = K[Math.min(6, i + 1)], t = i === 6 ? 0 : ease(seg(p, .45, 1)); if (i === 1) { fade = ease(seg(t, .2, .85)); if (fade > 0) mode = 1; } apply(a, b, t); const da = a.d * (i === 1 ? Math.max(1, far * .92) : far), db = b.d * (i + 1 === 1 ? Math.max(1, far * .92) : i + 1 === 2 ? 1 : far); view(lerp(da, db, t), lerp(a.s, b.s, t)); if (i < 2 || i > 3) { cam.rotation.y += Math.sin(time * .5) * .025 * idle * (i === 1 ? 1 - t : 1); } }
    if (mode) { tube.position.copy(cam.position).add(v.set(.1, 0, LZ).applyEuler(cam.rotation)); tube.rotation.copy(cam.rotation); mats.forEach(m => m.opacity = m.userData.o * fade); }
    canvas.classList.toggle('in', mode > 0);
  }
  function paint(time) {
    pose(cur, time); const mon = cur > 2.6 && cur < 5.98; if (video) { if (mon && on && video.paused) video.play().catch(() => {}); if ((!mon || !on) && !video.paused) video.pause(); }
    else if (mon && (time - shown > .04 || time < shown)) { shown = time; set.update(reduce ? 1 : time); key.castShadow = false; R.setRenderTarget(rt);R.clear(); R.render(set.scene, set.camera); R.setRenderTarget(null); key.castShadow = true; }
    C.updateProjectionMatrix(); R.setClearColor(0x000000, 0); R.clear();
    if (mode !== 2) R.render(scene, C); if (mode) { const f = mode === 2 ? THREE.AlwaysStencilFunc : THREE.EqualStencilFunc; mats.forEach(m => m.stencilFunc = f); R.clearDepth(); R.render(inside, C); }
  }
  function loop(now) {
    requestAnimationFrame(loop); if (!on || document.hidden) { last = now; if (video && !video.paused) video.pause(); return; } const dt = Math.min(.05, (now - last) / 1000), gap = now - last; last = now;
    if (cur < 0 || reduce) cur = target; else { const d = target - cur; cur = Math.abs(d) < .0004 ? target : cur + d * (1 - Math.exp(-dt * 8)); }
    if (reduce && !dirty && !video) return; if (dirty) dirty--;
    paint(now / 1000);
    // step resolution down when a device cannot hold about 40 frames a second
    if (gap > 26 && gap < 200) slow++; else slow = Math.max(0, slow - .5); if (slow > 40 && q > .5) { q = Math.max(.5, q - .17); slow = 0; size(); }
  }
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  function hit(e) { if (cur < 2.02 || cur > 2.97) return null; const b = canvas.getBoundingClientRect(); ptr.set((e.clientX - b.left) / W * 2 - 1, 1 - (e.clientY - b.top) / H * 2); ray.setFromCamera(ptr, C); const h = ray.intersectObjects(frames.map(f => f.userData.face))[0]; return h && h.distance > .12 ? h.object.userData.item : null; }
  stage.addEventListener('click', e => { const it = hit(e); if (it) open(it); }); film.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const it = e.target === canvas || e.target.classList.contains('film-copy') ? hit(e) : null; tip.classList.toggle('on', !!it); stage.style.cursor = it ? 'pointer' : ''; if (it) { tip.textContent = it.title; tip.style.transform = `translate(${Math.min(innerWidth - tip.offsetWidth - 12, e.clientX + 16)}px,${e.clientY + 18}px)`; } }); addEventListener('scroll', () => tip.classList.remove('on'), { passive: true });
  addEventListener('scroll', read, { passive: true }); new ResizeObserver(size).observe(stage); document.addEventListener('hb:lang', () => { const n = workList(); frames.forEach((f, i) => { Object.assign(f.userData.item, { title: n[i].title, kind: n[i].kind }); f.userData.relabel(); }); requestAnimationFrame(size); });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); film.classList.remove('ready'); });
  size(); cur = target; paint(performance.now() / 1000); film.classList.add('ready'); requestAnimationFrame(loop);
  window.__film = { K, at(u, t = 2) { cur = target = u; paint(t); }, frames, R, C, scene, set, get q() { return q; }, get mode() { return mode; } };
}
