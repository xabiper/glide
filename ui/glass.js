'use strict';
/* The new tab page's theme, live and blurred, behind a page. The page itself is made see-through by src/guest.js, which decides where that is safe.
   Here: drawing the theme, passing the pointer on to it, and making sure the words on top stay readable. */
const Glass = (() => {
  const KNOWN = new Map(), B = new Map(), CFG = { on: false, amount: 60, blur: 18, much: 'Medium', move: true, off: [], office: true }, PANELS = { Little: 97, Medium: 80, 'A lot': 58 };
  const cfg = () => S.settings.bg = { ...CFG, ...S.settings.bg }, busy = document.createElement('canvas'), eye = busy.getContext('2d', { willReadFrequently: true }); busy.width = 14; busy.height = 9; let raf = 0;
  const FIND = { google: ['Google', q => 'https://www.google.com/search?q=' + q], duckduckgo: ['DuckDuckGo', q => 'https://duckduckgo.com/?q=' + q], bing: ['Bing', q => 'https://www.bing.com/search?q=' + q], brave: ['Brave', q => 'https://search.brave.com/search?q=' + q] };
  // a new size wipes the picture, so it always gets drawn for a moment after that, also while Glide is not the app in front or things are calm
  const awake = b => b.t.view?.classList.contains('on') && !document.hidden && (b.due > performance.now() || !document.body.classList.contains('over') && inFront());

  function make(t) {
    const b = { t, el: h('div.glassbg'), veil: h('div.glassveil'), w: null, name: '', at: 40, last: 0, seen: 0, slow: 0, need: 0 }; b.el.append(b.veil); t.view.prepend(b.el); B.set(t, b); b.see = new ResizeObserver(() => size(b)); b.see.observe(b.el); return b;
  }
  function size(b) { const r = b.el.getBoundingClientRect(); if (!b.w || r.width < 20 || r.width === b.W && r.height === b.H) return; b.W = r.width; b.H = r.height; b.w.size(b.W, b.H, .55); b.due = performance.now() + 2500; b.seen = 0; kick(); } // it gets blurred anyway, so half the detail is plenty
  function retire(b) { b.w?.end?.(); b.cv?.remove(); b.w = b.cv = null; b.name = ''; }
  // Only pages you can see get drawn, plus the two you just came from: a computer can keep about sixteen of these pictures, and wipes the oldest after that
  const shows = b => !!b.t.view?.classList.contains('on');
  function show() { const at = performance.now(), idle = []; for (const t of visible()) if (t?.wv && !B.has(t)) nudge(t); for (const b of B.values()) if (shows(b)) { b.left = at; dress(b); b.due = Math.max(b.due || 0, at + 400); } else if (b.w) idle.push(b); idle.sort((x, y) => (y.left || 0) - (x.left || 0)).slice(2).forEach(retire); if (B.size) kick(); }
  function draw(b, dt) { b.w.frame(b.at += dt, dt); if (!b.lit) { b.lit = true; b.cv.style.opacity = 1; } }
  function dress(b) { // the theme of the space the page is in
    if (!shows(b)) return; let n = worldOf(space(b.t.space) || space()); if (!WORLDS[n]?.make || World.tooSlow) n = 'currents'; if (n === b.name) return; b.name = n; b.w?.end?.(); b.cv?.remove(); b.w = b.cv = null; b.el.classList.toggle('plain', n === 'currents');
    if (WORLDS[n].make) try { b.lit = false; const cv = b.cv = h('canvas', { style: { opacity: 0 } }); cv.addEventListener('webglcontextlost', () => { if (b.cv === cv) { retire(b); setTimeout(() => B.get(b.t) === b && (dress(b), kick()), 400); } }); b.w = WORLDS[n].make(b.cv); b.el.prepend(b.cv); b.W = 0; size(b); tint(b); if (b.W) for (let i = 0; i < (n === 'ink' ? 40 : 3); i++) draw(b, .016); } catch (e) { console.error('glass', n, e.message); b.cv?.remove(); b.w = b.cv = null; b.el.classList.add('plain'); }
    b.seen = 0;
  }
  const tint = b => b.w?.hue(+getComputedStyle(document.documentElement).getPropertyValue('--h') || 220, matchMedia('(prefers-color-scheme: dark)').matches || PRIVATE, World.page());

  // Reads the picture back in a few big squares and makes the veil just strong enough for text of the page's own colour.
  const lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, bright = (r, g, b) => .2126 * lin(r) + .7152 * lin(g) + .0722 * lin(b);
  // A light site on a dark theme gets the theme turned light, and a dark site on a light theme gets it dimmed, instead of a grey sheet over it
  const TURN = { flip: 'invert(1) hue-rotate(180deg) saturate(1.25)', dusk: 'brightness(.42) saturate(1.3)' }, turn = b => b.info?.mode !== 'web' || b.name === 'currents' ? '' : b.info.pale && skin().dark ? 'flip' : !b.info.pale && !skin().dark ? 'dusk' : '';
  function guard(b) {
    const i = b.info; if (!i || !b.cv || !b.W) { b.need = 0; return paint(b); } eye.filter = TURN[turn(b)] || 'none'; eye.drawImage(b.cv, 0, 0, 14, 9); eye.filter = 'none'; const d = eye.getImageData(0, 0, 14, 9).data, dark = i.mode === 'search' ? skin().dark : !i.pale, [R, G, Z] = veil(i), text = dark ? bright(225, 225, 228) : bright(50, 50, 56), want = i.mode === 'search' ? 4.2 : 5; let v = 0;
    for (; v < .96; v += .04) { let ok = 0; for (let k = 0; k < d.length; k += 4) { const x = bright(d[k] * (1 - v) + R * v, d[k + 1] * (1 - v) + G * v, d[k + 2] * (1 - v) + Z * v), c = (Math.max(x, text) + .05) / (Math.min(x, text) + .05); if (c >= want) ok++; } if (ok >= d.length / 4 * .97) break; }
    b.need = v; paint(b);
  }
  // the veil on search pages takes the theme's colour, so a photo behind it stays rosy, blue or green and never goes grey
  const tinted = dark => { const s = skin(), k = (dark ? 'd' : 'l') + s.h + '/' + s.c; if (tinted.k !== k) { eye.fillStyle = dark ? `oklch(.2 ${.052 * s.c} ${s.h})` : `oklch(.965 ${.016 * s.c} ${s.h})`; eye.fillRect(0, 0, 1, 1); tinted.v = [...eye.getImageData(0, 0, 1, 1).data].slice(0, 3); tinted.k = k; } return tinted.v; };
  const veil = i => i.mode === 'search' ? (skin().dark ? tinted(true) : tinted(false)) : i.base;
  function paint(b) { const c = cfg(), i = b.info; if (!i) return; const amount = i.mode === 'search' ? Math.max(c.amount, 40) : c.amount; b.shown = Math.max(1 - amount / 100, b.need); b.veil.style.background = `rgb(${veil(i).join(' ')})`; b.veil.style.opacity = b.shown.toFixed(3); b.el.style.setProperty('--gb', c.blur + 'px'); const f = turn(b); b.el.style.setProperty('--gt', TURN[f] || 'saturate(1)'); if (f !== b.turn) { b.turn = f; b.seen = 0; } }

  function frame(now) {
    raf = 0; let any = false; for (const b of B.values()) { if (!awake(b) || !b.w || !b.W) continue; const early = b.due > now, busy_ = !early && (b.stuck > now || Smooth.holds(b.t)); if (!early && (!cfg().move || Games.on(b.t))) continue; /* a game gets the graphics chip for itself */ any = true; if (now - b.last < (busy_ ? 150 : cfg().blur > 7 ? 42 : 31)) continue; /* behind a heavy page the theme only moves a few times a second */ /* blurred, a few frames less can't be seen */ const gap = now - b.last; b.last = now; if (!CALM || !b.lit || b.due > now || now - b.seen > 2500) { const dt = Math.min(busy_ ? .2 : .05, gap / 1000 || .03); draw(b, dt); } if (now - b.seen > 2500) { b.seen = now; guard(b); b.slow = gap > 90 && gap < 400 ? b.slow + 1 : 0; if (b.slow > 3 && !glide.test) { b.stuck = now + 60000; b.slow = 0; } } }
    if (any) raf = requestAnimationFrame(frame);
  }
  const kick = () => { raf ||= requestAnimationFrame(frame); };
  document.addEventListener('visibilitychange', kick); addEventListener('focus', kick); addEventListener('front', kick);

  function drop(t) { const b = B.get(t); if (!b) return; B.delete(t); b.see.disconnect(); b.w?.end?.(); b.el.remove(); b.dock?.remove(); b.palette?.remove(); t.view?.classList.remove('glass', 'found'); if (t.found) { t.found = null; if (t.el) paintTab(t); } }
  // The page says what it is: { mode, site, pale, base }, or nothing when it stays as it is.
  function told(t, i) { t.glassAt = performance.now(); if ((t.stays = !!i?.stay)) return drop(t); if (i?.mode === 'web') { const k = String(i.host || ''); if (i.base) { KNOWN.delete(k); KNOWN.set(k, [i.base, !!i.pale]); if (KNOWN.size > 200) KNOWN.delete(KNOWN.keys().next().value); } else { const d = skin().dark, [c, p] = KNOWN.get(k) || [d ? [28, 28, 30] : [255, 255, 255], !d]; i = { ...i, base: c, pale: p }; } } // still arriving: what this site looked like last time, or else the theme's own side
    if (!i || !t.view || !['web', 'search'].includes(i.mode) || !Array.isArray(i.base) || !i.base.every(Number.isFinite)) return drop(t); const b = B.get(t) || make(t); b.info = { mode: i.mode, site: FIND[i.site] ? i.site : '', pale: !!i.pale, own: !!i.own, base: i.base.slice(0, 3).map(v => clamp(v, 0, 255)) }; dress(b); b.seen = 0; b.cv ? paint(b) : guard(b); t.view.classList.add('glass'); t.view.classList.toggle('found', b.info.own); if (b.info.own) { t.found = { q: String(i.q || '').slice(0, 200) }; paintTab(t); const v = calc(t.found.q); if (v !== null) t.wv?.send('glass-sum', t.found.q, String(v)); } else if (t.found) { t.found = null; paintTab(t); } dock(b); kick(); }
  // A page can miss its cue: it was asleep, came back out of the browser's memory, or was still starting. So it is asked again a few times when the theme should be there and isn't.
  const nudge = (t, i = 0) => { clearTimeout(t.nudge); if (i > 5 || !cfg().on || !t.wv) return; t.nudge = setTimeout(() => { if (B.has(t) || t.stays || !t.view || !t.view.classList.contains('on') || t.errEl) return; let on = false; try { on = t.ready && /^https?:/.test(t.url) && !cfg().off.includes(new URL(t.url).host); } catch { /* not an address */ } if (on) t.wv.send('glass'); nudge(t, i + 1); }, [700, 1500, 3000, 6000, 12000, 25000][i]); };
  const left = t => { t.stays = false; const at = performance.now(); setTimeout(() => { if (B.has(t) && !(t.glassAt > at - 500)) drop(t); }, 160); nudge(t); }; // went to another page that did not ask for it

  /* the same search somewhere else */
  function dock(b) {
    b.dock?.remove(); b.dock = null; if (b.info.mode !== 'search' || b.info.own) return; const q = () => { try { return new URL(b.t.url).searchParams.get('q') || ''; } catch { return ''; } };
    b.dock = h('div.finders', { role: 'group', 'aria-label': 'Search with' }, Object.entries(FIND).map(([k, [n, f]]) => h('button.' + k + (k === b.info.site ? '.on' : ''), { 'data-tip': k === b.info.site ? n : 'Same search on ' + n, 'aria-label': n, onclick: () => { if (k !== b.info.site && q()) navigate(b.t, f(encodeURIComponent(q()))); } }, n.slice(0, 2))), h('hr'), h('button', { 'data-tip': 'Change the background', 'aria-label': 'Background', onclick: e => pop(e.currentTarget, controls(b.t)) }, icon('palette').firstChild)); b.t.view.append(b.dock);
  }

  // Glide's rose, for the tab of a search page. The same one as in src/results.js and the app icon.
  function mark() {
    const N = 'http://www.w3.org/2000/svg', el = (n, a) => { const e = document.createElementNS(N, n); for (const k in a) e.setAttribute(k, a[k]); return e; }, s = el('svg', { viewBox: '0 0 100 100', class: 'gmark', 'aria-hidden': 'true' }); s.append(el('rect', { width: 100, height: 100, rx: 27 }), el('image', { href: 'media/rose/mark.webp', width: 100, height: 100 })); return s;
  }

  function message(t, e) {
    const b = B.get(t), [a, c] = e.args, k = e.channel; if (k === 'glass') return told(t, a); if (!b) return; if (k === 'glass-open') { if (!/^https?:\/\//i.test(c)) return; if (a === 'peek') openPeek(c); else if (a === 'here') navigate(t, c); else { const n = openTab(c, { how: a === 'split' ? 'quiet' : 'background', after: t }); if (a === 'split') splitWith(n); } return; }
    // from Glide's search page (src/results.js), after a real click or key
    if (b.info?.own && k.startsWith('glass-') && t === active()) {
      if (k === 'glass-suggest') { const v = String(a).slice(0, 200); return void suggest(v).then(l => t.wv?.send('glass-suggest', c, l), () => {}); } if (k === 'glass-copy') return void glide.copy(String(a).slice(0, 200)); if (k === 'glass-home') return goHome();
      if (k === 'glass-engine') { if (FIND[a] && c) navigate(t, FIND[a][1](encodeURIComponent(String(c).slice(0, 1500)))); return; } if (k === 'glass-ask') { const v = String(a).slice(0, 1500), about = c ? `\n\n(I was reading this answer on a search page: ${String(c).slice(0, 1800)})` : ''; if (v && !PRIVATE) Assist.ask(v + about); return; }
      if (k === 'glass-palette') { const r = b.el.getBoundingClientRect(), p = h('i', { style: { position: 'absolute', left: clamp(a, 0, 1) * r.width - 34 + 'px', top: clamp(c, 0, 1) * r.height - 4 + 'px', width: '1px', height: '1px' } }); b.palette?.remove(); b.palette = p; t.view.append(p); return pop(p, controls(t)); }
    }
    if (k === 'glass-scroll') { const up = b.sy !== undefined && a < b.sy || a < 80; b.sy = a; b.dock?.classList.toggle('low', !up); return; } if (!Number.isFinite(a) || !Number.isFinite(c) || !b.w || CALM) return; const x = a * b.W, y = c * b.H;
    if (k === 'glass-move') { if (a < 0) { b.px = null; b.w.leave(); return; } b.w.move(x, y, b.px == null ? 0 : x - b.px, b.px == null ? 0 : y - b.py); b.px = x; b.py = y; } else if (k === 'glass-tap') b.w.tap(x, y);
  }

  /* what the pages need to know. The text goes with the theme, not with light or dark mode, because the theme is what is behind it */
  const skin = () => { const s = space(), tone = World.tone(), dark = tone ? tone === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches || PRIVATE; return { dark, h: Pepper.on() ? 345 : s.h, c: PRIVATE ? .35 : 1, calm: CALM, bg: cfg().on, panels: PANELS[cfg().much] || 80, off: cfg().off, office: cfg().office, pepper: Pepper.on() }; };
  let was = ''; const push = () => { if (!S) return; const v = skin(), k = JSON.stringify(v); for (const b of B.values()) { dress(b); tint(b); b.seen = 0; paint(b); } if (k !== was) { was = k; glide.skin(v); } kick(); };
  const hostHere = t => hostOf(t?.url || ''), offHere = t => cfg().off.includes(hostHere(t)), setOff = (t, v) => { const l = cfg().off, x = hostHere(t), i = l.indexOf(x); if (v && i < 0) l.push(x); if (!v && i >= 0) l.splice(i, 1); push(); save(); };

  const slider = (name, key, lo, hi, unit) => { const c = cfg(), v = h('input.vol', { type: 'range', min: lo, max: hi, value: c[key], 'aria-label': name }), f = () => v.style.setProperty('--v', (v.value - lo) / (hi - lo) * 100 + '%'); v.oninput = () => { cfg()[key] = +v.value; f(); for (const b of B.values()) paint(b); save(); }; f(); return v; };
  const setMove = on => { cfg().move = on; push(); save(); }, setOffice = on => { cfg().office = on; push(); save(); }, isOffice = t => /(^|\.)(onenote\.com|office\.com|officeapps\.live\.com|onedrive\.live\.com|cloud\.microsoft|sharepoint\.com)$/.test(hostHere(t));
  const switchTo = on => { cfg().on = on; push(); save(); };
  // t: also offers to leave this one site alone
  function controls(t) {
    const c = cfg(), web = t && B.get(t)?.info.mode !== 'search' && /^https?:/.test(t.url || ''), sw = (on, name, f) => h('button.sw' + (on ? '.on' : ''), { role: 'switch', 'aria-checked': on, 'aria-label': name, onclick: e => { const v = !e.currentTarget.classList.contains('on'); e.currentTarget.classList.toggle('on', v); e.currentTarget.setAttribute('aria-checked', v); f(v); } });
    return h('div.bgset', {}, h('div.line', {}, h('span', {}, 'Background on websites'), sw(c.on, 'Background on websites', switchTo)), h('div.line', {}, h('span', {}, 'Moving background'), sw(c.move, 'Moving background', setMove)), web && h('div.line', {}, h('span', {}, 'On ' + hostHere(t)), sw(!offHere(t), 'On this site', v => setOff(t, !v))), web && isOffice(t) && h('div.line', {}, h('span', {}, 'Microsoft apps'), sw(c.office, 'Background in Microsoft apps', setOffice)), h('div.line', {}, h('span', {}, 'Opacity'), slider('Opacity', 'amount', 5, 90)), h('div.line', {}, h('span', {}, 'Blur'), slider('Blur', 'blur', 0, 50)), h('div.line.tall', {}, h('span', {}, 'How much of the page'), seg(Object.keys(PANELS), c.much, n => { cfg().much = n; push(); save(); })));
  }
  return { kick, told, left, show, message, drop, push, skin, cfg, mark, controls, all: B, switchTo, setMove, setOffice, setOff, slider, B, PANELS, seg: () => seg(Object.keys(PANELS), cfg().much, n => { cfg().much = n; push(); save(); }) };
})();
