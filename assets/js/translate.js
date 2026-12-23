/* Admin auto-translation, fa <-> en, through the free MyMemory API (no key, about 5000 characters a day per connection).
   Only the text being edited is sent. Rule: the side typed first is the source; a side corrected by hand is never
   overwritten automatically, only by its own "translate" button, and every automatic change can be undone. */
(function () {
  'use strict';
  var API = 'https://api.mymemory.translated.net/get', KEY = 'hb.autotr', MAX = 450, cache = {}, state = new WeakMap();
  var NAME = { fa: 'فارسی', en: 'انگلیسی' };
  function on() { try { return localStorage.getItem(KEY) !== '0'; } catch (e) { return true; } }
  function bytes(s) { return new TextEncoder().encode(s).length; }
  // the brand must stay exact in both languages
  function brand(s, to) { return to === 'en' ? s.replace(/اچ[\u200c\s]?بی استودیو/g, 'HB Studio') : s; }
  function unbrand(s, to) { return to === 'fa' ? s.replace(/HB Studio|استودیو(?:ی)? HB|اچ[\u200c\s]?بی استودیو/g, 'اچ‌بی استودیو') : s; }
  function decode(s) { var t = document.createElement('textarea'); t.innerHTML = s; return t.value; }
  // the service takes 500 bytes at a time: cut at sentence ends, then at words
  function chunks(line) {
    var out = [], cur = ''; (line.match(/[^.!?؟؛;]+[.!?؟؛;]*\s*/g) || [line]).forEach(function (s) {
      (bytes(s) > MAX ? s.match(/\S+\s*/g) || [s] : [s]).forEach(function (p) { if (cur && bytes(cur + p) > MAX) { out.push(cur); cur = ''; } cur += p; });
    }); if (cur) out.push(cur); return out;
  }
  function one(q, from, to) {
    if (!/[A-Za-z\u0600-\u06ff]/.test(q)) return Promise.resolve(q);
    var k = from + '|' + to + '|' + q; if (cache[k]) return Promise.resolve(cache[k]);
    // onlyprivate=1: skip the public crowd-sourced memory, which gives wrong matches for short phrases
    return fetch(API + '?mt=1&onlyprivate=1&langpair=' + from + '|' + to + '&q=' + encodeURIComponent(q), { referrerPolicy: 'no-referrer', credentials: 'omit' }).then(function (r) { return r.json(); }).then(function (j) {
      var t = j && j.responseData && j.responseData.translatedText;
      if (j.quotaFinished || +j.responseStatus === 429 || /^MYMEMORY WARNING/i.test(t || '')) throw Object.assign(new Error('quota'), { friendly: 'سهم رایگان ترجمهٔ امروز تمام شد؛ فردا دوباره کار می‌کند.' });
      if (+j.responseStatus !== 200 || !t) throw new Error('bad'); return (cache[k] = decode(t).trim());
    });
  }
  function translate(text, from, to) {
    return Promise.all(text.split('\n').map(function (line) { return line.trim() ? Promise.all(chunks(brand(line, to)).map(function (c) { return one(c.trim(), from, to); })).then(function (a) { return a.join(' '); }) : ''; })).then(function (a) { return unbrand(a.join('\n'), to); });
  }
  window.HBTranslate = {
    translate: translate,
    toggle: function () { var l = document.createElement('label'), c = document.createElement('input'); l.className = 'chk'; l.lang = 'fa'; l.dir = 'rtl'; c.type = 'checkbox'; c.id = 'autotr'; c.checked = on(); c.onchange = function () { try { localStorage.setItem(KEY, c.checked ? '1' : '0'); } catch (e) {} }; l.appendChild(c); l.appendChild(document.createTextNode('ترجمهٔ خودکار')); return l; },
    // v: {en,fa}; els: the two inputs; changed(): marks the form dirty. Returns the status row.
    attach: function (v, els, changed) {
      var st = state.get(v); if (!st) state.set(v, st = { src: '', hand: {} });
      var timer = 0, run = 0, row = document.createElement('div'), msg = document.createElement('span'); row.className = 'tr'; row.dir = 'rtl'; row.lang = 'fa'; msg.setAttribute('role', 'status');
      function b(t, fn) { var x = document.createElement('button'); x.type = 'button'; x.textContent = t; x.onclick = fn; return x; }
      function set(lang, t) { v[lang] = t; els[lang].value = t; changed(); }
      function go(from) {
        var to = from === 'fa' ? 'en' : 'fa', text = v[from].trim(), id = ++run, before = v[to]; clearTimeout(timer); if (!text) return; msg.textContent = 'در حال ترجمه…';
        translate(text, from, to).then(function (t) {
          if (id !== run || v[to] !== before) return; if (t === before) { msg.textContent = ''; return; } set(to, t); st.hand[to] = false;
          msg.textContent = NAME[to] + ' نوشته شد. '; if (before) msg.appendChild(b('برگرداندن قبلی', function () { run++; set(to, before); st.hand[to] = true; msg.textContent = 'متن قبلی برگشت.'; }));
        }).catch(function (e) { if (id === run) msg.textContent = e.friendly || 'ترجمه انجام نشد؛ اینترنت را بررسی کنید و دوباره دکمهٔ ترجمه را بزنید.'; });
      }
      ['fa', 'en'].forEach(function (lang) {
        var other = lang === 'fa' ? 'en' : 'fa';
        els[lang].addEventListener('input', function () {
          run++; clearTimeout(timer); msg.textContent = ''; if (!st.src || !v[other].trim()) { st.src = lang; st.hand[other] = false; } if (lang !== st.src) { st.hand[lang] = true; return; }
          if (!on()) return; if (st.hand[other]) { msg.textContent = NAME[other] + ' را دستی اصلاح کرده‌اید؛ برای ترجمهٔ دوباره دکمه را بزنید.'; return; }
          timer = setTimeout(function () { go(lang); }, 1200);
        });
      });
      row.appendChild(b('فارسی ← انگلیسی', function () { st.src = 'fa'; go('fa'); })); row.appendChild(b('انگلیسی ← فارسی', function () { st.src = 'en'; go('en'); })); row.appendChild(msg); return row;
    }
  };
})();
