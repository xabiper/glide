'use strict';
/* The new tab page's theme, live and blurred, behind a page. The page itself is made see-through by src/guest.js, which decides where that is safe.
   Here: drawing the theme, passing the pointer on to it, and making sure the words on top stay readable. */
const Glass = (() => {
  const B = new Map(), CFG = { on: false, amount: 60, blur: 18, much: 'Medium', off: [] }, PANELS = { Little: 97, Medium: 80, 'A lot': 58 };
  const cfg = () => S.settings.bg = { ...CFG, ...S.settings.bg }, busy = document.createElement('canvas'), eye = busy.getContext('2d', { willReadFrequently: true }); busy.width = 14; busy.height = 9; let raf = 0;
  const FIND = { google: ['Google', q => 'https://www.google.com/search?q=' + q], duckduckgo: ['DuckDuckGo', q => 'https://duckduckgo.com/?q=' + q], bing: ['Bing', q => 'https://www.bing.com/search?q=' + q], brave: ['Brave', q => 'https://search.brave.com/search?q=' + q] };
  const awake = b => b.t.view?.classList.contains('on') && !document.hidden && !document.body.classList.contains('over') && (document.hasFocus() || glide.test);

  function make(t) {
    const b = { t, el: h('div.glassbg'), veil: h('div.glassveil'), w: null, name: '', at: 40, last: 0, seen: 0, slow: 0, need: 0 }; b.el.append(b.veil); t.view.prepend(b.el); B.set(t, b); b.see = new ResizeObserver(() => size(b)); b.see.observe(b.el); dress(b); return b;
  }
  function size(b) { const r = b.el.getBoundingClientRect(); if (!b.w || r.width < 20) return; b.W = r.width; b.H = r.height; b.w.size(b.W, b.H, .55); } // it gets blurred anyway, so half the detail is plenty
  function dress(b) { // the theme of the space the page is in
    let n = worldOf(space(b.t.space) || space()); if (!WORLDS[n]?.make || World.tooSlow) n = 'currents'; if (n === b.name) return; b.name = n; b.w?.end?.(); b.cv?.remove(); b.w = b.cv = null; b.el.classList.toggle('plain', n === 'currents');
    if (WORLDS[n].make) try { b.cv = h('canvas'); b.w = WORLDS[n].make(b.cv); b.el.prepend(b.cv); b.W = 0; size(b); tint(b); if (b.W) for (let i = 0; i < (n === 'ink' ? 40 : 3); i++) b.w.frame(b.at += .016, .016); } catch (e) { console.error('glass', n, e.message); b.cv?.remove(); b.w = b.cv = null; b.el.classList.add('plain'); }
    b.seen = 0;
  }
  const tint = b => b.w?.hue(+getComputedStyle(document.documentElement).getPropertyValue('--h') || 220, matchMedia('(prefers-color-scheme: dark)').matches || PRIVATE, World.page());

  // Reads the picture back in a few big squares and makes the veil just strong enough for text of the page's own colour.
  const lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, bright = (r, g, b) => .2126 * lin(r) + .7152 * lin(g) + .0722 * lin(b);
  function guard(b) {
    const i = b.info; if (!i || !b.cv || !b.W) { b.need = 0; return paint(b); } eye.drawImage(b.cv, 0, 0, 14, 9); const d = eye.getImageData(0, 0, 14, 9).data, dark = i.mode === 'search' ? skin().dark : !i.pale, [R, G, Z] = veil(i), text = dark ? bright(225, 225, 228) : bright(50, 50, 56), want = i.mode === 'search' ? 4.2 : 5; let v = 0;
    for (; v < .96; v += .04) { let ok = 0; for (let k = 0; k < d.length; k += 4) { const x = bright(d[k] * (1 - v) + R * v, d[k + 1] * (1 - v) + G * v, d[k + 2] * (1 - v) + Z * v), c = (Math.max(x, text) + .05) / (Math.min(x, text) + .05); if (c >= want) ok++; } if (ok >= d.length / 4 * .97) break; }
    b.need = v; paint(b);
  }
  const veil = i => i.mode === 'search' ? (skin().dark ? [22, 20, 28] : [247, 244, 247]) : i.base;
  function paint(b) { const c = cfg(), i = b.info; if (!i) return; const amount = i.mode === 'search' ? Math.max(c.amount, 40) : c.amount; b.shown = Math.max(1 - amount / 100, b.need); b.veil.style.background = `rgb(${veil(i).join(' ')})`; b.veil.style.opacity = b.shown.toFixed(3); b.el.style.setProperty('--gb', c.blur + 'px'); }

  function frame(now) {
    raf = 0; let any = false; for (const b of B.values()) { if (!awake(b) || !b.w || !b.W || b.stuck) continue; any = true; if (now - b.last < 31) continue; const gap = now - b.last; b.last = now; if (!CALM || !b.seen) { const dt = Math.min(.05, gap / 1000 || .03); b.w.frame(b.at += dt, dt); } if (now - b.seen > 2500) { b.seen = now; guard(b); b.slow = gap > 90 && gap < 400 ? b.slow + 1 : 0; if (b.slow > 3 && !glide.test) b.stuck = true; } }
    if (any) raf = requestAnimationFrame(frame);
  }
  const kick = () => { raf ||= requestAnimationFrame(frame); };
  document.addEventListener('visibilitychange', kick); addEventListener('focus', kick);

  function drop(t) { const b = B.get(t); if (!b) return; B.delete(t); b.see.disconnect(); b.w?.end?.(); b.el.remove(); b.dock?.remove(); t.view?.classList.remove('glass'); }
  // The page says what it is: { mode, site, pale, base }, or nothing when it stays as it is.
  function told(t, i) { t.glassAt = performance.now(); if (!i || !t.view || !['web', 'search'].includes(i.mode) || !Array.isArray(i.base) || !i.base.every(Number.isFinite)) return drop(t); const b = B.get(t) || make(t); b.info = { mode: i.mode, site: FIND[i.site] ? i.site : '', pale: !!i.pale, base: i.base.slice(0, 3).map(v => clamp(v, 0, 255)) }; dress(b); b.seen = 0; paint(b); guard(b); t.view.classList.add('glass'); dock(b); kick(); }
  const left = t => { const at = performance.now(); setTimeout(() => { if (B.has(t) && !(t.glassAt > at - 500)) drop(t); }, 160); }; // went to another page that did not ask for it

  /* the same search somewhere else */
  function dock(b) {
    b.dock?.remove(); b.dock = null; if (b.info.mode !== 'search') return; const q = () => { try { return new URL(b.t.url).searchParams.get('q') || ''; } catch { return ''; } };
    b.dock = h('div.finders', { role: 'group', 'aria-label': 'Search with' }, Object.entries(FIND).map(([k, [n, f]]) => h('button.' + k + (k === b.info.site ? '.on' : ''), { 'data-tip': k === b.info.site ? n : 'Same search on ' + n, 'aria-label': n, onclick: () => { if (k !== b.info.site && q()) navigate(b.t, f(encodeURIComponent(q()))); } }, n.slice(0, 2))), h('hr'), h('button', { 'data-tip': 'Change the background', 'aria-label': 'Background', onclick: e => pop(e.currentTarget, controls(b.t)) }, icon('palette').firstChild)); b.t.view.append(b.dock);
  }

  function message(t, e) {
    const b = B.get(t), [a, c] = e.args, k = e.channel; if (k === 'glass') return told(t, a); if (!b) return; if (k === 'glass-open') { if (!/^https?:\/\//i.test(c)) return; if (a === 'peek') openPeek(c); else if (a === 'here') navigate(t, c); else { const n = openTab(c, { how: a === 'split' ? 'quiet' : 'background', after: t }); if (a === 'split') splitWith(n); } return; }
    if (k === 'glass-scroll') { const up = b.sy !== undefined && a < b.sy || a < 80; b.sy = a; b.dock?.classList.toggle('low', !up); return; } if (!Number.isFinite(a) || !Number.isFinite(c) || !b.w || CALM) return; const x = a * b.W, y = c * b.H;
    if (k === 'glass-move') { if (a < 0) { b.px = null; b.w.leave(); return; } b.w.move(x, y, b.px == null ? 0 : x - b.px, b.px == null ? 0 : y - b.py); b.px = x; b.py = y; } else if (k === 'glass-tap') b.w.tap(x, y);
  }

  /* what the pages need to know. The text goes with the theme, not with light or dark mode, because the theme is what is behind it */
  const skin = () => { const s = space(), tone = World.tone(), dark = tone ? tone === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches || PRIVATE; return { dark, h: s.h, c: PRIVATE ? .35 : 1, calm: CALM, bg: cfg().on, panels: PANELS[cfg().much] || 80, off: cfg().off }; };
  let was = ''; const push = () => { if (!S) return; const v = skin(), k = JSON.stringify(v); for (const b of B.values()) { dress(b); tint(b); b.seen = 0; paint(b); } if (k !== was) { was = k; glide.skin(v); } kick(); };
  const hostHere = t => hostOf(t?.url || ''), offHere = t => cfg().off.includes(hostHere(t)), setOff = (t, v) => { const l = cfg().off, x = hostHere(t), i = l.indexOf(x); if (v && i < 0) l.push(x); if (!v && i >= 0) l.splice(i, 1); push(); save(); };

  const slider = (name, key, lo, hi, unit) => { const c = cfg(), v = h('input.vol', { type: 'range', min: lo, max: hi, value: c[key], 'aria-label': name }), f = () => v.style.setProperty('--v', (v.value - lo) / (hi - lo) * 100 + '%'); v.oninput = () => { cfg()[key] = +v.value; f(); for (const b of B.values()) paint(b); save(); }; f(); return v; };
  const switchTo = on => { cfg().on = on; push(); save(); };
  // t: also offers to leave this one site alone
  function controls(t) {
    const c = cfg(), web = t && B.get(t)?.info.mode !== 'search' && /^https?:/.test(t.url || ''), sw = (on, name, f) => h('button.sw' + (on ? '.on' : ''), { role: 'switch', 'aria-checked': on, 'aria-label': name, onclick: e => { const v = !e.currentTarget.classList.contains('on'); e.currentTarget.classList.toggle('on', v); e.currentTarget.setAttribute('aria-checked', v); f(v); Sound.ui(v ? 'on' : 'off'); } });
    return h('div.bgset', {}, h('div.line', {}, h('span', {}, 'Background on websites'), sw(c.on, 'Background on websites', switchTo)), web && h('div.line', {}, h('span', {}, 'On ' + hostHere(t)), sw(!offHere(t), 'On this site', v => setOff(t, !v))), h('div.line', {}, h('span', {}, 'Opacity'), slider('Opacity', 'amount', 5, 90)), h('div.line', {}, h('span', {}, 'Blur'), slider('Blur', 'blur', 0, 50)), h('div.line.tall', {}, h('span', {}, 'How much of the page'), seg(Object.keys(PANELS), c.much, n => { cfg().much = n; push(); save(); })));
  }
  return { told, left, message, drop, push, skin, cfg, controls, switchTo, setOff, slider, B, PANELS, seg: () => seg(Object.keys(PANELS), cfg().much, n => { cfg().much = n; push(); save(); }) };
})();
