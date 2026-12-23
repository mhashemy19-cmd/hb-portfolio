/* Admin live preview: shows the site next to the editor, fed with the unsaved draft.
   site.js asks window.__hbDraft() for content when it runs inside this frame. Nothing here publishes anything. */
(function () {
  'use strict';
  var PAGES = { site: 'index', ui: 'index', home: 'index', contact: 'contact', contactPage: 'contact', work: 'work', projects: 'work', studio: 'studio', tools: 'tools', about: 'about', services: 'services' };
  var NAMES = [['index', 'خانه'], ['work', 'نمونه‌کارها'], ['project', 'صفحهٔ پروژه'], ['services', 'خدمات'], ['tools', 'ابزارها'], ['product', 'صفحهٔ محصول'], ['about', 'درباره'], ['contact', 'تماس'], ['studio', 'استودیو']];
  var A, fr, box, sel, note, pick = false, dev = 'desktop', lang = 'fa', url = '', timer = 0, sig = '', on = true, back = 0;
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function btn(x, fn, pressed) { var b = el('button', 'lp-b', x); b.type = 'button'; b.onclick = fn; if (pressed != null) b.setAttribute('aria-pressed', String(pressed)); return b; }
  function win() { try { return fr && fr.contentWindow && fr.contentWindow.HB ? fr.contentWindow : null; } catch (e) { return null; } }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  // parts drawn once by the 3D scenes: when one of these changes the page is loaded again, otherwise text is swapped in place
  function signature() { var c = A.S.content; return JSON.stringify([(c.projects || []).map(function (p) { return [p.id, p.category, p.cover, p.images, p.video, p.title]; }), ((c.tools || {}).items || []).map(function (t) { return [t.id, t.name, t.demo, t.poster, t.image]; }), ((c.home || {}).reel || {}).video, (c.work || {}).categories]); }
  window.__hbDraft = function () { return A && A.S.content ? { content: clone(A.S.content), media: A.S.previews } : null; };
  function load(u, keep) { url = u; var w = win(); back = keep && w ? w.scrollY : 0; sig = signature(); fr.src = '../' + u + (u.indexOf('?') < 0 ? '?' : '&') + 'lang=' + lang; note.textContent = 'در حال بارگذاری…'; }
  function page(name) {
    var c = A.S.content, id = '';
    if (name === 'project') id = (c.projects[0] || {}).id; if (name === 'product') id = ((c.tools.items || [])[0] || {}).id;
    load(name + '.html' + (id ? '?id=' + encodeURIComponent(id) : ''));
  }
  function update() {
    clearTimeout(timer); if (!on || !fr) return; note.textContent = 'در حال اعمال…';
    timer = setTimeout(function () { var w = win(); if (!w || !w.HB.preview) return load(url, true); if (/^studio/.test(url) || (sig !== signature() && /^(index|work)/.test(url))) return load(url, true); w.HB.preview(clone(A.S.content), A.S.previews); done(); }, 350);
  }
  function done() { note.textContent = A.S.dirty ? 'پیش‌نمایش تغییرات منتشرنشده' : 'همان نسخهٔ منتشرشده'; }
  function fit() { if (!box || !box.clientWidth) return; var w = dev === 'mobile' ? 390 : 1280, h = box.clientHeight, W = box.clientWidth, k = Math.min(1, W / w), hh = dev === 'mobile' ? Math.max(h, 700) : h / k; if (dev === 'mobile') k = Math.min(1, h / hh, W / w); fr.style.width = w + 'px'; fr.style.height = hh + 'px'; fr.style.transform = 'scale(' + k + ')'; fr.style.left = Math.max(0, (W - w * k) / 2) + 'px'; }
  function goTo(w, n) { var s = n.closest('.shot'); w.document.documentElement.style.scrollBehavior = 'auto'; if (s) w.scrollTo(0, s.offsetTop + s.offsetHeight * (s.nextElementSibling ? .08 : 0)); else n.scrollIntoView({ block: 'center' }); }
  // clicking something in the preview opens its field on the left
  function source(t) {
    var n = t.closest('[data-t]'); if (n) return n.getAttribute('data-t'); n = t.closest('[data-ui]'); if (n) return 'ui.' + n.getAttribute('data-ui'); n = t.closest('[data-img]'); if (n) return n.getAttribute('data-img');
    var c = A.S.content, a = t.closest('a[href*="?id="]'), q = a && new URL(a.href).searchParams.get('id'), i = function (l, id) { for (var k = 0; k < l.length; k++) if (l[k].id === id) return k; return -1; }, k;
    if (q) { if ((k = i(c.projects, q)) > -1) return 'projects.' + k; if ((k = i(c.tools.items, q)) > -1) return 'tools.items.' + k; }
    if (t.closest('#fields,#teaser')) return 'home.services.items'; if (t.closest('.tool') && (k = i(c.tools.items, t.closest('.tool').id)) > -1) return 'tools.items.' + k;
    var here = new URL(win().location.href).searchParams.get('id'); if (t.closest('#project') && (k = i(c.projects, here)) > -1) return 'projects.' + k; if (/product\.html/.test(win().location.pathname) && (k = i(c.tools.items, here)) > -1) return 'tools.items.' + k;
    if (t.closest('#bio,#timeline,#software')) return 'about'; if (t.closest('#tiers')) return 'services.tiers'; return '';
  }
  function hook() {
    var w = win(); if (!w) { note.textContent = 'پیش‌نمایش باز نشد؛ «تازه‌سازی» را بزنید.'; return; } var d = w.document, st = d.createElement('style'); st.textContent = '.rv{opacity:1!important;transform:none!important}.hb-pick *{cursor:crosshair!important}.hb-pick :is([data-t],[data-ui],[data-img],.card,.tool,#fields,#plugs a):hover{outline:2px dashed #9cc0ea;outline-offset:4px}'; d.head.appendChild(st); d.documentElement.classList.toggle('hb-pick', pick);
    var m = w.location.pathname.match(/([\w-]+)\.html$/), n = m ? m[1] : 'index'; if (sel.querySelector('[value="' + n + '"]')) sel.value = n; var q = new URL(w.location.href); q.searchParams.delete('lang'); url = n + '.html' + q.search;
    d.addEventListener('click', function (e) { if (!pick) return; e.preventDefault(); e.stopPropagation(); var p = source(e.target); if (p) A.open(p); else note.textContent = 'برای این بخش فیلد مستقیمی نیست.'; }, true);
    w.HB.onReady(function () { setTimeout(function () { if (back) { d.documentElement.style.scrollBehavior = 'auto'; w.scrollTo(0, back); back = 0; } }, 250); }); done();
  }
  function toggle(v) { on = v; document.body.classList.toggle('lp-on', v); try { localStorage.setItem('hb.pv', v ? '1' : '0'); } catch (e) {} if (v) { if (!fr.src) load(url); else update(); fit(); } }
  window.HBPreview = {
    update: update, toggle: function () { toggle(!on); },
    tab: function (t) { if (!fr || !on) return; var p = PAGES[t]; if (p && url.indexOf(p + '.html') !== 0) page(p); },
    focus: function (path) { var w = win(); if (!w || !on || !path) return; var m = path.match(/^(projects|tools\.items)\.(\d+)/); if (m) { var it = (m[1] === 'projects' ? A.S.content.projects : A.S.content.tools.items)[+m[2]], u = (m[1] === 'projects' ? 'project' : 'product') + '.html?id=' + encodeURIComponent(it.id); if (it.id && url !== u) load(u); return; } var p = path; while (p.indexOf('.') > 0) { var n = w.document.querySelector('[data-t="' + p + '"],[data-img="' + p + '"],[data-t^="' + p + '."]'); if (n) return goTo(w, n); p = p.replace(/\.[^.]*$/, ''); } },
    mount: function (api) {
      A = api; pick = false; var root = el('aside', 'lp'); root.setAttribute('aria-label', 'پیش‌نمایش سایت'); root.dir = 'rtl'; root.lang = 'fa'; var bar = el('div', 'lp-bar'); sel = el('select'); sel.setAttribute('aria-label', 'صفحه'); NAMES.forEach(function (n) { var o = el('option', '', n[1]); o.value = n[0]; sel.appendChild(o); }); sel.onchange = function () { page(sel.value); };
      var bd = btn('دسکتاپ', function () { dv('desktop'); }, true), bm = btn('موبایل', function () { dv('mobile'); }, false), bl = btn('EN', function () { lang = lang === 'fa' ? 'en' : 'fa'; bl.textContent = lang === 'fa' ? 'EN' : 'فا'; load(url, true); }), bp = btn('انتخاب از روی سایت', function () { pick = !pick; bp.setAttribute('aria-pressed', String(pick)); var w = win(); if (w) w.document.documentElement.classList.toggle('hb-pick', pick); note.textContent = pick ? 'روی هر متن یا کار بزنید تا فیلدش باز شود.' : ''; if (!pick) done(); }, false);
      function dv(x) { dev = x; bd.setAttribute('aria-pressed', String(x === 'desktop')); bm.setAttribute('aria-pressed', String(x === 'mobile')); fit(); }
      [sel, bd, bm, bl, bp, btn('تازه‌سازی', function () { load(url, true); })].forEach(function (b) { bar.appendChild(b); }); var x = btn('بستن', function () { toggle(false); }); x.className += ' lp-x'; bar.appendChild(x);
      note = el('p', 'lp-note'); note.setAttribute('role', 'status'); box = el('div', 'lp-box'); fr = el('iframe'); fr.title = 'پیش‌نمایش سایت'; fr.addEventListener('load', hook); box.appendChild(fr); root.appendChild(bar); root.appendChild(box); root.appendChild(note); dev = 'desktop';
      if (window.ResizeObserver) new ResizeObserver(fit).observe(box); url = (PAGES[A.S.tab] || 'index') + '.html'; var saved; try { saved = localStorage.getItem('hb.pv'); } catch (e) {} setTimeout(function () { toggle(innerWidth > 1100 && saved !== '0'); }, 0); return root;
    }
  };
})();
