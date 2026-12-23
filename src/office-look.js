'use strict';
// Lets the theme show through Word, Excel, PowerPoint and OneNote on the web. Their editor sits in frames of its own, so this runs in each of those.
// The area around the page becomes see-through, the paper stays mostly white, and menus, dialogs and side panels stay as they are.
// It only changes colours: it reads no words and touches nothing that gets saved.
const MS = /(^|\.)(onenote\.com|office\.com|officeapps\.live\.com|onedrive\.live\.com|cloud\.microsoft|sharepoint\.com)$/;
const look = o => `(() => {
  const O = ${JSON.stringify(o)}, KEY = Symbol.for('glide-look'), A = 'data-gl-ms'; let L = globalThis[KEY];
  if (!O) { L?.stop(); return null; } if (L) { L.set(O); return L.base; } if (!document.body) return null;
  const css = new CSSStyleSheet(), seen = new WeakMap(), W = () => innerWidth, H = () => innerHeight; let timer = 0, beat = 0, n = 0;
  const FLOAT = '[role=dialog],[role=alertdialog],[role=menu],[role=listbox],[role=tooltip],.ms-Layer,.ms-Callout,.ms-Callout-main,[class*=fui-Popover],[class*=fui-Menu],[class*=fui-Dialog]';
  const rgb = s => { const m = (s || '').match(/[\\d.]+/g); return m && /^rgba?\\(/.test(s) ? [+m[0], +m[1], +m[2], m[3] === undefined ? 1 : +m[3]] : [0, 0, 0, 0]; }, lum = c => .3 * c[0] + .59 * c[1] + .11 * c[2], grey = c => Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]) < 34;
  const paint = o => css.replaceSync('html,body{background:transparent!important;color-scheme:light!important}iframe{color-scheme:light}[' + A + '=clear]{background-color:transparent!important;background-image:none!important}[' + A + '=paper]{background-color:rgb(255 255 255/' + o.paper + ')!important;background-image:none!important}[' + A + '=ink]{background-color:rgb(32 32 34/' + o.paper + ')!important;background-image:none!important}[' + A + '=sheet]{opacity:' + o.paper + '!important}canvas[' + A + '=sheet]{opacity:' + (o.paper - .08) + '!important}'); // a spreadsheet is all paper, so it lets a little more through
  const box = e => { const r = e.getBoundingClientRect(), w = Math.min(W(), r.right) - Math.max(0, r.left), h = Math.min(H(), r.bottom) - Math.max(0, r.top); return w > 0 && h > 0 ? { w, h, r } : null; };
  const own = e => { const s = getComputedStyle(e), c = rgb(s.backgroundColor); if (c[3] > .5) return c; const g = s.backgroundImage.includes('gradient') && !s.backgroundImage.includes('url(') ? (s.backgroundImage.match(/rgba?\\([^)]*\\)/g) || []).map(rgb).filter(c => c[3] > .5) : []; return g[0] || null; };
  function scan(all) {
    if (W() < 200 || H() < 200) return; if (all) css.disabled = true; const l = new Set(); for (const x of [.03, .12, .25, .38, .5, .62, .75, .88, .97]) for (const y of [.2, .35, .5, .65, .8, .95]) for (const e of document.elementsFromPoint(W() * x, H() * y)) l.add(e);
    for (const e of [...l]) for (let p = e.parentElement; p && !l.has(p); p = p.parentElement) l.add(p); // also what the pointer goes through
    const marks = [], big = []; for (const e of l) { if (e === document.body || e === document.documentElement) continue; const b = box(e); if (!b || b.h < H() * .3 || b.w < 340) continue; if (e.closest(FLOAT)) continue; const pic = /^(IMG|CANVAS)$/.test(e.tagName); if (!all && e.hasAttribute(A) && seen.has(e)) { big.push({ e, b, c: seen.get(e), pic }); continue; } if (pic) { big.push({ e, b, c: [255, 255, 255, 1], pic }); seen.set(e, [255, 255, 255, 1]); continue; } const c = own(e); if (c && grey(c)) { seen.set(e, c); big.push({ e, b, c }); } }
    const dark = big.filter(k => !k.pic).reduce((n, k) => n + (lum(k.c) < 110 ? 1 : -1), 0) > 0;
    for (const k of big) { const full = k.b.w >= W() * .84, white = dark ? lum(k.c) > 22 && lum(k.c) < 70 : lum(k.c) > 250, top = !big.some(o => o !== k && k.e.contains(o.e) && (o.pic || lum(o.c) > 250 || dark)); let what = k.pic ? 'sheet' : 'clear'; if (!k.pic && top && white && !big.some(o => o.pic && o.e.tagName === 'CANVAS')) what = dark ? 'ink' : 'paper'; else if (!k.pic && !full && !white && top) what = 'clear'; marks.push([k.e, what]); if (full && !L.base) L.base = k.c.slice(0, 3).map(Math.round); }
    if (all) { css.disabled = false; const room = big.find(k => !k.pic && k.b.w >= W() * .84); if (room) L.base = room.c.slice(0, 3).map(Math.round); } for (const [e, w] of marks) if (e.getAttribute(A) !== w) e.setAttribute(A, w);
  }
  const soon = () => { timer ||= setTimeout(() => { timer = 0; scan(false); }, 140); }, eye = new MutationObserver(soon);
  L = globalThis[KEY] = { base: null, set: paint, stop() { delete globalThis[KEY]; clearInterval(beat); clearTimeout(timer); eye.disconnect(); removeEventListener('scroll', soon, true); removeEventListener('resize', soon); document.adoptedStyleSheets = document.adoptedStyleSheets.filter(s => s !== css); for (const e of document.querySelectorAll('[' + A + ']')) e.removeAttribute(A); } };
  paint(O); document.adoptedStyleSheets = [...document.adoptedStyleSheets, css]; scan(true); eye.observe(document.body, { childList: true, subtree: true }); addEventListener('scroll', soon, { capture: true, passive: true }); addEventListener('resize', soon);
  beat = setInterval(() => { if (!document.hidden) scan(++n % 8 === 0 || n < 4); }, 1500); return L.base;
})()`;
module.exports = { MS, look };
