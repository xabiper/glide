'use strict';
// Small building blocks: DOM helpers, springs, the search/command box, and the start-page canvas.
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const WIN = glide.win, MOD = e => WIN ? e.ctrlKey : e.metaKey;
// Shortcuts are written the Mac way and shown the Windows way there.
const KEYS = s => !WIN ? s : s.replace('⌥Space', 'Ctrl+Space').replace('⌘Y', 'Ctrl+H').replace(/([⌥⇧⌘]+)\s?/g, (_, k) => (k.includes('⌘') ? 'Ctrl+' : '') + (k.includes('⌥') ? 'Alt+' : '') + (k.includes('⇧') ? 'Shift+' : ''));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
function icon(name) { const i = document.createElement('i'); i.innerHTML = `<svg viewBox="0 0 24 24">${ICONS[name] || ''}</svg>`; return i; }
// Page titles and addresses are untrusted, so everything goes in as text, never as HTML.
function h(tag, props = {}, ...kids) {
  const [t, ...cls] = tag.split('.'), el = document.createElement(t || 'div');
  if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') for (const [a, b] of Object.entries(v)) el.style.setProperty(a, b);
    else if (k in el && k !== 'list') el[k] = v; else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat().filter(x => x != null && x !== false));
  return el;
}
for (const el of $$('[data-i]')) { const svg = icon(el.dataset.i).firstChild; el.prepend(svg); }
const setIcon = (el, name) => { if (el.dataset.i === name) return; el.dataset.i = name; el.querySelector('svg').replaceWith(icon(name).firstChild); };

// Every click counts. A button can be drawn again between pressing and letting go (a page got its icon, a song went on), or slide a few pixels because something above it moved. The browser then drops the click. This gives it to the button that was pressed, or to the one that took its place.
(() => {
  const KIND = 'button,a[href],[role=button],[role=switch],summary'; let p = null; const at = t => t?.closest?.(KIND), sign = e => [e.tagName, e.id, e.classList[0], e.getAttribute('aria-label') || e.dataset.tip || e.textContent.slice(0, 80)].join('|');
  addEventListener('pointerdown', e => { const el = e.isTrusted && !e.button && at(e.target); p = el ? { el, sign: sign(el), x: e.clientX, y: e.clientY, t: e.timeStamp } : null; }, true);
  addEventListener('click', e => { if (p && e.isTrusted) p.done = p.done || p.el.contains(e.target) || at(e.target) && sign(at(e.target)) === p.sign; }, true);
  addEventListener('pointercancel', () => { p = null; }, true);
  addEventListener('pointerup', e => {
    const q = p; if (!q || !e.isTrusted || e.button || Math.hypot(e.clientX - q.x, e.clientY - q.y) > 9 || e.timeStamp - q.t > 1500) return;
    setTimeout(() => { if (q.done) return; q.done = true; const el = q.el.isConnected ? q.el : document.elementsFromPoint(q.x, q.y).map(at).find(x => x && sign(x) === q.sign); if (el && !el.disabled && el.getClientRects().length) el.click(); });
  }, true);
})();

// Real spring curves, sampled into CSS linear() easings.
function spring(stiff, damp, n = 48) {
  let x = 0, v = 0, t = 0; const pts = [], dt = 1 / 240;
  while (t < 3) { v += (stiff * (1 - x) - damp * v) * dt; x += v * dt; t += dt; pts.push(x); if (Math.abs(1 - x) < .0008 && Math.abs(v) < .01) break; }
  const out = []; for (let i = 0; i <= n; i++) out.push(i === n ? 1 : +pts[Math.floor(i / n * (pts.length - 1))].toFixed(4));
  return `linear(${out.join(',')})`;
}
const SPRING = spring(260, 17), SOFT = spring(230, 27);
document.documentElement.style.setProperty('--spring', SPRING);
document.documentElement.style.setProperty('--soft', SOFT);
let CALM = false;
const anim = (el, frames, ms = 420, easing = SOFT, extra = {}) => el.animate(frames, { duration: CALM ? 1 : ms, easing, ...extra });
function flip(els, mutate) {
  const a = els.map(e => [e, e.getBoundingClientRect()]);
  mutate();
  for (const [e, r] of a) {
    if (!e.isConnected) continue;
    const n = e.getBoundingClientRect(), dx = r.left - n.left, dy = r.top - n.top;
    if (r.width && (Math.abs(dx) > .5 || Math.abs(dy) > .5)) anim(e, [{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }]);
  }
}

/* ---- addresses ---- */
const ENGINES = { Google: 'https://www.google.com/search?q=', DuckDuckGo: 'https://duckduckgo.com/?q=', Bing: 'https://www.bing.com/search?q=', Brave: 'https://search.brave.com/search?q=' };
const hostOf = u => { try { return new URL(u).host.replace(/^www\./, ''); } catch { return ''; } };
const pretty = u => { try { const x = new URL(u); return (x.host.replace(/^www\./, '') + (x.pathname === '/' ? '' : decodeURI(x.pathname)) + x.search); } catch { return u; } };
function asURL(q) {
  q = q.trim();
  if (/^https?:\/\/\S+$/i.test(q)) { try { return new URL(q).href; } catch { return null; } }
  if (/\s/.test(q) || !q) return null; if (/^glide:(\/\/)?music\/?$/i.test(q)) return 'glide://music';
  const local = /^(localhost|\d{1,3}(\.\d{1,3}){3}|\[[0-9a-f:]+\])(:\d+)?([/?#].*)?$/i.test(q);
  if (local || /^([\p{L}\d](?:[\p{L}\d-]*[\p{L}\d])?\.)+[\p{L}]{2,}(:\d+)?([/?#].*)?$/iu.test(q)) { try { return new URL((local ? 'http://' : 'https://') + q).href; } catch { return null; } }
  return null;
}
// A tiny calculator (no eval).
function calc(src) {
  if (!/^[\d\s.,+\-*/x×÷()%^]+$/i.test(src) || !/\d\s*[+\-*/x×÷%^]\s*[\d(.\-]/i.test(src)) return null;
  const s = src.replace(/[x×]/gi, '*').replace(/÷/g, '/').replace(/[\s,]/g, ''); let i = 0;
  const atom = () => { if (s[i] === '-') { i++; return -power(); } if (s[i] === '+') { i++; return power(); } if (s[i] === '(') { i++; const v = sum(); if (s[i++] !== ')') throw 0; return v; } const m = /^\d*\.?\d+|^\d+\./.exec(s.slice(i)); if (!m) throw 0; i += m[0].length; return parseFloat(m[0]); };
  const power = () => { const a = atom(); if (s[i] === '^') { i++; return a ** power(); } return a; };
  const prod = () => { let a = power(); while ('*/%'.includes(s[i] || '!')) { const o = s[i++], b = power(); a = o === '*' ? a * b : o === '/' ? a / b : a % b; } return a; };
  const sum = () => { let a = prod(); while ('+-'.includes(s[i] || '!')) { const o = s[i++], b = prod(); a = o === '+' ? a + b : a - b; } return a; };
  try { const v = sum(); return i === s.length && Number.isFinite(v) ? +v.toPrecision(12) : null; } catch { return null; }
}
function fav(src, label = '') {
  const letter = () => h('span.ltr', { style: { '--lh': [...label].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7) } }, (label.match(/[\p{L}\d]/u) || ['·'])[0]);
  const box = h('span.fav');
  if (!src) box.append(letter()); else { const im = h('img', { alt: '', draggable: false }); im.onerror = () => im.replaceWith(letter()); im.src = src; box.append(im); }
  return box;
}

/* ---- the search and command box ---- */
class Omni {
  constructor(root, o) {
    Object.assign(this, { root, o, input: $('input', root), list: $('.omni-list', root), items: [], i: 0, seq: 0, typed: '' });
    this.input.addEventListener('input', e => { this.typed = this.input.value; this.query(this.typed, /^insert/.test(e.inputType || '')); });
    this.input.addEventListener('keydown', e => this.key(e));
  }
  key(e) {
    if (e.isComposing) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Tab') { e.preventDefault(); this.move(e.key === 'ArrowUp' || e.shiftKey ? -1 : 1); }
    else if (e.key === 'Enter') { e.preventDefault(); this.run(this.i, e); }
    else if (e.key === 'Escape') { e.preventDefault(); this.o.escape?.(); }
  }
  move(d) {
    if (!this.items.length) return;
    this.select((this.i + d + this.items.length) % this.items.length);
    const it = this.items[this.i]; this.input.value = it.fill ?? this.typed;
  }
  select(i) {
    this.i = i; $$('.row', this.list).forEach((r, n) => r.classList.toggle('on', n === i));
    const s = $('.sel', this.list); if (s) s.style.transform = `translateY(${i * 42}px)`;
  }
  run(i, e = {}) {
    let it = this.items[i];
    if (!it) { const v = this.input.value; if (!v.trim()) return; it = { url: asURL(v) || this.o.searchURL(v) }; }
    this.o.run(it, { newTab: MOD(e), side: e.altKey });
  }
  async query(q, completing) {
    const seq = ++this.seq, base = this.o.items(q);
    if (completing && base.complete && q) {
      const full = base.complete;
      this.input.value = q + full.slice(q.length); this.input.setSelectionRange(q.length, full.length);
    }
    this.show(base);
    if (q.trim().length > 1 && this.o.suggest && !base.noSuggest) {
      const more = await this.o.suggest(q); if (seq !== this.seq) return;
      const have = new Set(base.map(x => (x.title || '').toLowerCase()));
      const add = more.filter(t => !have.has(t.toLowerCase())).slice(0, 4).map(t => ({ icon: 'search', title: t, url: this.o.searchURL(t), fill: t }));
      if (add.length) { const keep = this.i, m = base.slice(0, 8 - Math.min(add.length, 3)); this.show([...m, ...add].slice(0, 8), keep); }
    }
  }
  show(items, keep = 0) {
    this.items = items;
    if (!items.length) { this.list.style.height = '0px'; return; }
    const old = $('.in', this.list), sel = $('.sel', this.list) || h('div.sel');
    const box = h('div.in', {}, sel, items.map((it, n) => {
      const r = h('button.row', { tabIndex: -1, onmousemove: () => this.i !== n && this.select(n), onmousedown: e => e.preventDefault(), onclick: e => this.run(n, e) },
        it.icon ? h('span.fav', {}, icon(it.icon)) : fav(it.img, it.host || it.title), h('span.t', {}, it.title), h('span.s', {}, it.sub || ''), h('span.k', {}, it.kind || ''));
      return r;
    }));
    old ? old.replaceWith(box) : this.list.append(box);
    if (!old || this.list.offsetHeight < 10) $$('.row', box).forEach((r, n) => anim(r, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], 300, SOFT, { delay: n * 18, fill: 'backwards' }));
    this.select(clamp(keep, 0, items.length - 1));
    this.list.style.height = items.length * 42 + 8 + 'px';
  }
  reset(v = '') { this.input.value = this.typed = v; this.seq++; this.show([]); this.list.replaceChildren(); }
}

/* ---- start page: a field of strokes that leans away from the pointer ---- */
const Flow = (() => {
  const cv = $('#flow'), cx = cv.getContext('2d'); let W = 0, H = 0, raf = 0, on = false, last = 0, awake = 0, col = '#888';
  const p = { x: -999, y: -999, vx: 0, vy: 0, tx: -999, ty: -999, e: 0 }, waves = [];
  function size() { if (!on) return; const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio, 2); if (!r.width) return; W = r.width; H = r.height; cv.width = W * d; cv.height = H * d; cx.setTransform(d, 0, 0, d, 0, 0); cx.lineCap = 'round'; }
  function frame(t) {
    raf = 0; if (!on || document.hidden) return;
    raf = requestAnimationFrame(frame);
    if (t > awake && t - last < 48) return; // drift slowly when nobody is touching it
    last = t; draw(t);
  }
  function draw(t) {
    if (!W) return size();
    cx.clearRect(0, 0, W, H); cx.strokeStyle = col;
    const px = p.x, py = p.y; p.x += (p.tx - p.x) * .16; p.y += (p.ty - p.y) * .16; p.vx = p.vx * .86 + (p.x - px) * .14; p.vy = p.vy * .86 + (p.y - py) * .14;
    p.e += ((t < awake ? 1 : 0) - p.e) * .05;
    const s = t * .00016, G = 25, buckets = Array.from({ length: 8 }, () => new Path2D());
    while (waves.length && t - waves[0].t > 1900) waves.shift();
    for (let y = G / 2; y < H + G; y += G) for (let x = G / 2 + (Math.round(y / G) % 2) * G / 2; x < W + G; x += G) {
      const n = Math.sin(x * .0042 + s * 2.1) + Math.sin(y * .0061 - s * 1.6) + Math.sin((x + y) * .0031 + s);
      let a = n * .85 - .35, len = 5.5 + n * 1.6, k = 0;
      const dx = x - p.x, dy = y - p.y, d2 = dx * dx + dy * dy;
      if (d2 < 48400) { k = (1 - Math.sqrt(d2) / 220) ** 2 * p.e; const t2 = Math.atan2(dy, dx) + 1.2; let dd = t2 - a; dd = Math.atan2(Math.sin(dd), Math.cos(dd)); a += dd * Math.min(1, k * 2.2); len += k * 13; }
      let ox = dx * k * .14 + p.vx * k * 1.3, oy = dy * k * .14 + p.vy * k * 1.3;
      for (const w of waves) { const wx = x - w.x, wy = y - w.y, d = Math.hypot(wx, wy), age = (t - w.t) / 1900, q = Math.exp(-(((d - age * 900) / 60) ** 2)) * (1 - age); if (q > .01) { ox += wx / (d || 1) * q * 26; oy += wy / (d || 1) * q * 26; len += q * 10; k = Math.max(k, q); } }
      const tx = Math.max(0, (x - W * .42) / (W * .2)), ty = (y - H * .47) / (H * .33), text = (1 - .97 * Math.exp(-tx * tx - ty ** 4)) * (1 - .97 * Math.exp(-tx * tx - ((y - H + 34) / 34) ** 4));
      const al = clamp((.17 + (n + 3) * .035 + k * .8) * text, 0, 1), b = buckets[Math.min(7, Math.floor(al * 8))], c = Math.cos(a) * len, z = Math.sin(a) * len;
      b.moveTo(x + ox - c, y + oy - z); b.lineTo(x + ox + c, y + oy + z);
    }
    buckets.forEach((b, i) => { cx.globalAlpha = (i + .7) / 8; cx.lineWidth = 1.2 + i * .13; cx.stroke(b); });
  }
  const host = $('#start');
  host.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(); p.tx = e.clientX - r.left; p.ty = e.clientY - r.top; if (p.x < -900) { p.x = p.tx; p.y = p.ty; } awake = performance.now() + 2200; });
  host.addEventListener('pointerdown', e => { if (e.target.closest('button,input,.omni')) return; const r = cv.getBoundingClientRect(); waves.push({ x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() }); awake = performance.now() + 2600; });
  new ResizeObserver(size).observe(cv);
  const kick = () => { if (on && !raf && !document.hidden) raf = requestAnimationFrame(frame); };
  document.addEventListener('visibilitychange', kick);
  return {
    run(v) { on = v; if (v) { this.tint(); size(); kick(); } else if (W) { W = 0; cv.width = cv.height = 0; } },
    tint() { const e = h('span', { style: { color: 'var(--accent)' } }); document.body.append(e); col = getComputedStyle(e).color; e.remove(); if (CALM && on) requestAnimationFrame(draw); },
    burst() { waves.push({ x: W * .75, y: H * .5, t: performance.now() }); awake = performance.now() + 2200; },
  };
})();
// a picture that ships with Glide, ready for the graphics chip
const picture = async (n, alpha) => createImageBitmap(new Blob([await glide.media(n)]), { imageOrientation: 'flipY', premultiplyAlpha: alpha ? 'premultiply' : 'none' });

// Is this window the one in front? A page only knows about itself, and a click into a website takes the focus away from Glide's own page, so the window tells.
let FRONT = document.hasFocus(); const inFront = () => FRONT || document.hasFocus() || glide.test;
glide.on(m => { if (m.type === 'front') { FRONT = m.on; if (m.on) dispatchEvent(new Event('front')); } });
