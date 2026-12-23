// Work frames for the lens tunnel and the floating space, built from content.json
import * as THREE from 'three';
const HB = window.HB, F = '"Yekan Bakh",sans-serif';
export function workList() {
  const c = HB.content, cats = {}; (c.work && c.work.categories || []).forEach(x => cats[x.id] = x.label);
  const list = (c.projects || []).map(p => ({ id: p.id, cat: p.category, title: HB.L(p.title), kind: HB.L(cats[p.category]), image: p.cover || (p.images || [])[0] || '', video: p.video, poster: p.cover, href: HB.pageUrl('project.html') + '?id=' + encodeURIComponent(p.id) }));
  (c.tools && c.tools.items || []).forEach(t => { const v = t.demo && (t.demo.video || t.demo) || t.demoVideo || t.video; if (typeof v === 'string' && v) list.push({ id: t.id, cat: 'demo', title: HB.L(t.name), kind: HB.L(t.kind), image: (t.demo && t.demo.poster) || t.demoPoster || t.poster || '', video: v, poster: (t.demo && t.demo.poster) || t.demoPoster || t.poster || '', href: HB.pageUrl('product.html') + '?id=' + encodeURIComponent(t.id) }); });
  return list;
}
export function open(it) { if (it.video) HB.openLightbox([{ video: it.video, poster: it.poster, title: it.title }]); else location.href = it.href; }
function cover(it) { // typographic frame for work that has no picture yet
  const c = document.createElement('canvas'); c.width = 900; c.height = 600; const g = c.getContext('2d'), rtl = HB.lang === 'fa';
  const l = g.createLinearGradient(0, 0, 900, 600); l.addColorStop(0, '#15223a'); l.addColorStop(1, '#3a5f89'); g.fillStyle = l; g.fillRect(0, 0, 900, 600);
  g.direction = rtl ? 'rtl' : 'ltr'; g.textAlign = 'start'; const x = rtl ? 840 : 60; g.fillStyle = '#fff'; let s = 74, lines;
  do { s -= 4; g.font = `850 ${s}px ${F}`; lines = ['']; it.title.split(' ').forEach(w => { const t = (lines[lines.length - 1] + ' ' + w).trim(); if (g.measureText(t).width > 760) lines.push(w); else lines[lines.length - 1] = t; }); } while (lines.length > 3 && s > 40);
  lines.forEach((t, i) => g.fillText(t, x, 540 - (lines.length - 1 - i) * s * 1.35)); g.font = `600 30px ${F}`; g.fillStyle = '#c7dcf5'; g.fillText(it.kind, x, 88);
  return tex(c);
}
const tex = src => { const t = new THREE.CanvasTexture(src); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
function frame(w, h, r) { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); const g = new THREE.ShapeGeometry(s, 8), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5); return g; }
let play; const badge = () => { if (play) return play; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = 'rgba(10,19,34,.72)'; g.strokeStyle = 'rgba(220,234,250,.8)'; g.lineWidth = 5; g.beginPath(); g.arc(128, 128, 118, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(102, 78); g.lineTo(182, 128); g.lineTo(102, 178); g.fill(); return play = tex(c); };
// one frame whose area is constant whatever the picture's shape; size = square root of that area
export async function makeFrame(it, size, matOpts = {}) {
  let t, a = 1.5; if (it.image) try { t = await new THREE.TextureLoader().loadAsync(HB.img(it.image)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; a = t.image.width / t.image.height; } catch (e) { /* falls through to the drawn cover */ }
  if (!t) { t = cover(it); it.drawn = true; } const h = size / Math.sqrt(a), w = h * a, grp = new THREE.Group(), mat = o => new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, ...matOpts, ...o });
  const edge = new THREE.Mesh(frame(w + size * .022, h + size * .022, size * .061), mat({ color: 0x7fa3cc, opacity: .55 })); edge.position.z = -.001 * size; const face = new THREE.Mesh(frame(w, h, size * .05), mat({ map: t })); const back = new THREE.Mesh(edge.geometry, mat({ color: 0x14233b, side: THREE.BackSide })); back.position.z = -.002 * size;
  grp.add(edge, back, face); if (it.video) { const b = new THREE.Mesh(new THREE.PlaneGeometry(size * .24, size * .24), mat({ map: badge() })); b.position.z = .006 * size; grp.add(b); }
  face.userData.item = it; grp.userData = { face, item: it, relabel() { if (it.drawn) { face.material.map.dispose(); face.material.map = cover(it); } } }; return grp;
}
