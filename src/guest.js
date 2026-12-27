'use strict';
// Runs isolated inside each page. Two jobs: notice sideways two-finger swipes the page itself doesn't use, and let the theme show through.
const { ipcRenderer, webFrame, contextBridge } = require('electron');
// A page can compare its own size with the window's to guess that developer tools are open beside it. Glide's sidebar looks just like that, and Discord then hides your sign-in, which was lost
// when Glide closed. The part of the window a page has is all the window there is for it, so that is what it gets told.
if (process.isMainFrame && /^https?:$/.test(location.protocol)) webFrame.executeJavaScript(`for(const [k,i] of [['outerWidth','innerWidth'],['outerHeight','innerHeight']])try{Object.defineProperty(window,k,{get:()=>window[i],set(){},configurable:true,enumerable:true})}catch{}`).catch(() => {});
// "Not asked yet" about the microphone and the camera reads as that, and not as blocked. Otherwise pages like Discord give up before they ever ask.
if (process.isMainFrame && /^https?:$/.test(location.protocol)) try { contextBridge.executeInMainWorld({ args: [n => ipcRenderer.sendSync('may', n)], func: may => {
  if (!window.Permissions) return; const P = Permissions.prototype; P.query = new Proxy(P.query, { apply: (f, me, a) => { const r = Reflect.apply(f, me, a), n = a[0]?.name; return n !== 'microphone' && n !== 'camera' ? r : r.then(s => { const real = Object.getOwnPropertyDescriptor(PermissionStatus.prototype, 'state').get; Object.defineProperty(s, 'state', { configurable: true, enumerable: true, get: () => { const v = real.call(s); return v === 'denied' ? may(n) : v; } }); return s; }); } });
} }); } catch { /* the page keeps what it had */ }
let sum = 0, timer = null, blocked = false;
const canScroll = (el, dx) => {
  for (; el && el.nodeType === 1; el = el.parentElement || el.getRootNode()?.host) {
    if (el.scrollWidth > el.clientWidth + 1) {
      const o = getComputedStyle(el).overflowX, root = el === document.documentElement || el === document.body;
      if ((o === 'auto' || o === 'scroll' || root && o !== 'hidden') && (dx < 0 ? el.scrollLeft > 0 : el.scrollLeft < el.scrollWidth - el.clientWidth - 1)) return true;
    }
  }
  return false;
};
window.addEventListener('wheel', e => {
  if (!e.isTrusted || e.ctrlKey) return;
  if (sum === 0 && !blocked && (e.defaultPrevented || Math.abs(e.deltaX) < Math.abs(e.deltaY) * 1.6 || canScroll(e.composedPath()[0], e.deltaX))) blocked = true;
  clearTimeout(timer);
  timer = setTimeout(() => { if (!blocked && sum) ipcRenderer.sendToHost('swipe-end', sum); sum = 0; blocked = false; }, 110);
  if (blocked) return;
  sum += e.deltaX;
  ipcRenderer.sendToHost('swipe', sum);
}, { passive: true });

/* ---- glass: the theme from the new tab page showing through a page ----
   Two uses. On search pages everything becomes glass in Glide's colours. On other sites (off until somebody turns it on) only plain backgrounds
   let the theme through. Either way every surface is looked at first, by what it looks like and not by name, so pictures, videos, coloured parts
   and writing areas stay as they are. Nothing on a page is moved or removed, and nothing here is visible to the page's own scripts except marks. */
(() => {
  if (!/^https?:$/.test(location.protocol)) return;
  let S = ipcRenderer.sendSync('glass', location.href); // null when this page stays as it is
  const R = globalThis.__glideResults, own = () => S?.mode === 'search' && R?.mode === 'own', wrap = () => S?.mode === 'search' && R?.mode === 'wrap'; // Glide's own search page, see results.js
  const HEAD = { google: '#searchform,#gb,#top_nav,#hdtb,[role=navigation]:has(a[href*="udm="]),#footcnt,.sfbg,#easter-egg,header#kO001e', bing: '#b_header,#b_footer,.b_scopebar,#id_h,#mfa_root,#b_mcw,#b-scopeListContainer', duckduckgo: '#header_wrapper,#react-duckbar,[data-testid=header],[data-testid=duckbar],footer,[data-testid^=serp-popover],[data-testid=floating-feedback-prompt]', brave: '#site-header,#nav-tabs,footer,#footer,header.header,.site-header' };
  let sheet = null, eye = null, raf = 0, pale = null, base = null, told = false, deck = 0, rest = []; const wait = new Set(), solid = new WeakSet(), tinted = new WeakSet(), carded = new WeakSet();
  const SITES = {
    google: { card: '#m-x-content,#rso .MjjYud,#rso>div:not(:has(.MjjYud)),#rhs .kp-wholepage,#rhs>div>div:not(:has(.kp-wholepage)),#bres>div', ai: '#m-x-content', link: 'a:has(h3)', title: '#rso h3', box: '.RNNXgb', gap: '.MjjYud{margin-bottom:12px!important}#appbar,#fbar,#footcnt>div>div{border-color:var(--gl-line)!important}html[data-glr=wrap] :is(.LoygGf,.E5eFb){display:contents!important}' },
    bing: { card: '#b_topw>li,#b_results>li:not(.b_pag):not(.b_msg),#b_context>li', ai: 'li:has(#copans_container)', link: 'h2 a', title: '.b_algo h2 a', box: '.b_searchboxForm', gap: '#b_results>li{margin-bottom:12px!important}#b_header{border-color:transparent!important}' },
    duckduckgo: { card: '[data-testid=mainline] ol>li:not(:empty),[data-testid=sidebar] .react-module>div', ai: 'li:has([data-testid^=duckassist],a[href*="assist"])', link: '[data-testid=result-title-a]', title: '[data-testid=result-title-a]', box: '[data-testid=search-form-input-wrapper]', gap: '[data-testid=mainline] ol>li{margin-bottom:12px!important}html[data-glr=wrap] nav:not([class*=menu]){position:relative!important;top:0!important}html[data-glr=wrap] div:empty:has(+nav){display:none!important}div:has(>[class*=anomaly-modal__modal]){z-index:2147481000!important}[class*=anomaly-modal__modal]{background:var(--gl-pop)!important;color:var(--gl-ink)!important;border-radius:22px!important;box-shadow:0 20px 70px rgb(0 0 0/.45)!important}' },
    brave: { card: '#llm-snippet,#mixed-main>.snippet,#mixed-top>.snippet:not(#llm-snippet),.serp-columns-side>*,#sidebar>*', ai: '#llm-snippet', link: 'a:has(.title)', title: '.title.search-snippet-title', box: '#searchform', gap: '#mixed-main>.snippet{margin-bottom:12px!important}#site-header,#nav-tabs{border-color:transparent!important}' },
  };
  let scheme = 'light'; // a dark page paints a black sheet behind itself unless its outermost element says it is light. What is inside keeps the page's own choice
  const css = () => {
    const search = S.mode === 'search', d = S.dark, h = S.h, c = S.c, at = (l, k, a = 1) => `oklch(${l} ${(k * c).toFixed(3)} ${h} / ${a})`, site = SITES[S.site], V = !search ? '' : (d
      ? { ink: at(.97, .01), ink2: at(.84, .02), ink3: at(.72, .025), link: at(.87, .1), seen: 'oklch(.8 .08 310)', card: at(.25, .055, .5), chip: 'rgb(255 255 255/.11)', chip2: 'rgb(255 255 255/.2)', pop: at(.25, .05, .95), line: 'rgb(255 255 255/.13)', spot: 'rgb(255 255 255/.13)', acc: at(.8, .13), own: at(.8, .13, .24), on: '#14121a' }
      : { ink: at(.22, .03), ink2: at(.4, .035), ink3: at(.5, .035), link: at(.42, .15), seen: 'oklch(.45 .13 310)', card: 'rgb(255 255 255/.62)', chip: 'rgb(0 0 0/.065)', chip2: 'rgb(0 0 0/.12)', pop: 'rgb(255 255 255/.95)', line: 'rgb(0 0 0/.09)', spot: 'rgb(255 255 255/.75)', acc: at(.56, .16), own: at(.62, .15, .17), on: '#fff' });
    const vars = search ? Object.entries(V).map(([k, v]) => `--gl-${k}:${v}`).join(';') : `--gl-pa:${S.panels}%`;
    const page = !search ? '' : `html{--gl-page:100vh}html[data-glr=own]{overflow:hidden auto!important;height:auto!important;min-height:100vh!important;width:auto!important;min-width:0!important;max-width:none!important;margin:0!important;padding:0!important}html[data-glr=own]>body{visibility:hidden!important;position:absolute!important;inset:0 0 auto 0!important;width:auto!important;min-width:0!important;margin:0!important;height:var(--gl-page)!important;min-height:0!important;max-height:none!important;overflow:clip!important;transform:none!important;filter:none!important;opacity:1!important;z-index:1}html[data-glr=own]>body :not([data-glive],[data-glive] *){visibility:hidden!important;pointer-events:none!important}html[data-glr=own] [data-glup]{overflow:visible!important;contain:none!important;clip-path:none!important;content-visibility:visible!important;opacity:1!important;filter:none!important}html[data-glr=own] [data-glive]{visibility:visible!important;pointer-events:auto!important;position:absolute!important;left:0!important;top:0!important;right:auto!important;margin:0!important;padding:0!important;border:0!important;box-shadow:none!important;background:none!important;width:var(--gl-w,600px)!important;zoom:var(--gl-z,1)!important;max-width:none!important;max-height:900px!important;overflow:auto!important;translate:var(--gl-tx,0) var(--gl-ty,0)!important;z-index:3!important}html[data-glr=wrap]{display:flex!important;flex-direction:column!important;height:auto!important;overflow-x:hidden!important}html[data-glr=wrap]>body{order:1;position:relative!important;width:100%!important;min-width:0!important;flex:1 0 auto}html[data-glr=wrap]>glide-page{order:0;position:sticky!important;top:0}html[data-glr=wrap] :is(${HEAD[S.site]}){display:none!important}`;
    const shared = page + `:root{${vars}}[data-gl~=m],[data-gl~=m]::before,[data-gl~=m]::after{transition:none!important}[data-gl~=bn]::before,[data-gl~=an]::after{background:none!important}${search ? `html{color-scheme:light!important}body{color-scheme:${scheme}}html,body{background-color:transparent!important}` : ''}[data-gl~=clear]{background-color:transparent!important}[data-gl~=nograd]{background-image:none!important}`;
    if (!search && bold()) return page; if (!search) return shared + `html,body{transition:none!important}html:not([data-gl~=m]){color-scheme:light!important;background:transparent!important}body{color-scheme:${scheme}}html:not([data-gl~=m])>body{background:transparent!important}[data-gl~=panel]{background-color:color-mix(in srgb,var(--gl-o) var(--gl-pa),transparent)!important}[data-gl~=pane]{background-color:color-mix(in srgb,var(--gl-o) calc(var(--gl-pa)*.45),transparent)!important}[data-gl~=bar]{background-color:color-mix(in srgb,var(--gl-o) 86%,transparent)!important;backdrop-filter:blur(18px) saturate(1.3)}`;
    return shared + `
      ${own() ? '' : 'body{color:var(--gl-ink)!important;-webkit-font-smoothing:antialiased}'}
      [data-gl~=soft]{background-color:var(--gl-chip)!important}[data-gl~=chip]{background-color:var(--gl-chip)!important;transition:background-color .2s!important}[data-gl~=chip]:hover,[data-gl~=hov]:hover{background-color:var(--gl-chip2)!important}[data-gl~=hov]:not(:hover){background-color:transparent!important}
      [data-gl~=pop]{background-color:var(--gl-pop)!important;border-color:var(--gl-line)!important}[data-gl~=bar]{background-color:color-mix(in srgb,var(--gl-pop) 80%,transparent)!important;backdrop-filter:blur(22px) saturate(1.4)}
      [data-gl~=bc]::before,[data-gl~=ac]::after{background:var(--gl-chip)!important}[data-gl~=be]::before,[data-gl~=ae]::after{background:var(--gl-ink)!important}[data-gl~=edge]{border-color:var(--gl-ink)!important}[data-gl~=glyph]{background-color:var(--gl-ink2)!important}[data-gl~=line]{border-color:var(--gl-line)!important}[data-gl~=flat]{box-shadow:none!important}
      [data-gl~=ink]{color:var(--gl-ink)!important}[data-gl~=ink2]{color:var(--gl-ink2)!important}[data-gl~=link]{color:var(--gl-link)!important}[data-gl~=hue]{color:oklch(from var(--gl-o) ${d ? 'max(l,.78)' : 'min(l,.5)'} c h)!important}
      [data-gl~=fill]{fill:var(--gl-ink2)!important}[data-gl~=stroke]{stroke:var(--gl-ink2)!important}[data-gl~=mark]{background-color:var(--gl-own)!important;border-radius:5px}
      ::placeholder{color:var(--gl-ink3)!important}input,textarea{caret-color:var(--gl-acc)!important}::selection{background:var(--gl-own)}
      html{scrollbar-color:var(--gl-chip2) transparent}
      ${site.box}{background:var(--gl-card)!important;border:0!important;border-radius:20px!important;box-shadow:inset 0 0 0 1px var(--gl-line)!important;transition:box-shadow .25s!important}${site.box}:focus-within{box-shadow:inset 0 0 0 1.5px var(--gl-acc),0 8px 30px rgb(0 0 0/.16)!important}
      ${site.title}{font-size:20px!important;line-height:27px!important;font-weight:600!important;letter-spacing:-.012em!important;color:var(--gl-link)!important;text-decoration:none!important}${site.title.split(',').map(x => 'a:visited ' + x + ',' + x + ':visited').join()}{color:var(--gl-seen)!important}
      [data-glc]{position:relative;box-sizing:border-box!important;margin-left:-20px!important;margin-right:-20px!important;width:calc(100% + 40px)!important;max-width:none!important;padding:16px 20px!important;border:0!important;border-radius:20px!important;
        background:radial-gradient(440px circle at var(--gl-x,-600px) var(--gl-y,-600px),var(--gl-spot),transparent 70%),var(--gl-card)!important;box-shadow:inset 0 0 0 1px var(--gl-line),0 8px 28px rgb(0 0 0/.09)!important;
        transform:perspective(1100px) rotateX(var(--gl-rx,0deg)) rotateY(var(--gl-ry,0deg));transition:transform .5s cubic-bezier(.2,1.3,.4,1),box-shadow .3s!important}
      [data-glc]:is(:hover,:focus-within){z-index:4;box-shadow:inset 0 0 0 1px var(--gl-line),0 16px 44px rgb(0 0 0/.18)!important}
      [data-glc~=in]{animation:gl-in .55s calc(var(--gl-i)*50ms) cubic-bezier(.2,.9,.3,1) backwards}@keyframes gl-in{from{opacity:0;transform:translateY(22px) scale(.985)}}
      [data-glc~=sel]{box-shadow:inset 0 0 0 2px var(--gl-acc),0 16px 44px rgb(0 0 0/.2)!important}
      @property --gl-a{syntax:'<angle>';inherits:false;initial-value:120deg}
      [data-glc~=ai]::before{content:''!important;position:absolute!important;inset:0!important;width:auto!important;height:auto!important;padding:1.6px;border-radius:inherit;pointer-events:none;background:conic-gradient(from var(--gl-a),${[0, 70, 150, 230, 310, 360].map((k, i) => `oklch(${d ? .82 : .66} ${.13 * Math.max(c, .4)} ${(h + (i % 5) * 34) % 360})`).join()});mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0);opacity:.85}
      [data-glc~=ai]:hover::before{animation:gl-turn 7s linear infinite}@keyframes gl-turn{to{--gl-a:480deg}}
      ${site.gap}
      ${S.calm ? '[data-glc]{transform:none!important;animation:none!important;transition:none!important}[data-glc~=ai]:hover::before{animation:none}' : ''}`;
  };

  /* ---- looking at colours ---- */
  const rgba = s => { // [r, g, b, a] from whatever way the browser writes it down
    if (!s || s === 'none' || s === 'transparent') return [0, 0, 0, 0]; const n = (s.replace(/display-p3|a98-rgb|rec2020/, '').match(/-?\d*\.?\d+(e-?\d+)?/g) || []).map(Number); if (s.startsWith('rgb')) return [n[0], n[1], n[2], n[3] ?? 1];
    if (s.startsWith('color')) return [n[0] * 255, n[1] * 255, n[2] * 255, n[3] ?? 1]; const ok = s.startsWith('ok'), lch = /lch/.test(s), t = n[2] * Math.PI / 180, [L, A, B] = lch ? [n[0], n[1] * Math.cos(t), n[1] * Math.sin(t)] : n; let x;
    if (ok) { const q = [L + .3963377774 * A + .2158037573 * B, L - .1055613458 * A - .0638541728 * B, L - .0894841775 * A - 1.291485548 * B].map(v => v ** 3); x = [4.0767416621 * q[0] - 3.3077115913 * q[1] + .2309699292 * q[2], -1.2684380046 * q[0] + 2.6097574011 * q[1] - .3413193965 * q[2], -.0041960863 * q[0] - .7034186147 * q[1] + 1.707614701 * q[2]]; }
    else { const f = (L + 16) / 116, g = v => v > 6 / 29 ? v ** 3 : (v - 4 / 29) * .128418, X = .9643 * g(f + A / 500), Y = g(f), Z = .8251 * g(f - B / 200); x = [3.1341 * X - 1.6174 * Y - .4907 * Z, -.9788 * X + 1.9161 * Y + .0335 * Z, .0719 * X - .2290 * Y + 1.4052 * Z]; }
    return [...x.map(v => Math.max(0, Math.min(255, 255 * (v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055)))), n[3] ?? 1]; };
  const lum = c => .3 * c[0] + .59 * c[1] + .11 * c[2], sat = c => Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]);
  const SKIP = /^(SCRIPT|STYLE|LINK|META|NOSCRIPT|TEMPLATE|IMG|VIDEO|CANVAS|IFRAME|PICTURE|SOURCE|OBJECT|EMBED|BR|HEAD|TITLE|OPTION)$/i;
  const worded = e => { if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName)) return true; for (const n of e.childNodes) if (n.nodeType === 3 && /\S/.test(n.data)) return true; return false; };

  // What the page is painted on: its own background, or else whatever covers most of the window.
  function ground() {
    if (own()) { let dark = 0, light = 0; for (const l of R.lives) for (const e of l.querySelectorAll('*')) if (worded(e)) { const c = rgba(getComputedStyle(e).color); if (sat(c) < 60) lum(c) > 128 ? light++ : dark++; } return light > dark ? [28, 28, 30, 1] : [255, 255, 255, 1]; }
    for (const e of [document.body, document.documentElement]) { const c = e && rgba(getComputedStyle(e).backgroundColor); if (c && c[3] > .5) return c; }
    const n = {}; let best = null; for (const x of [.08, .3, .5, .7, .92]) for (const y of [.15, .5, .85]) for (const e of document.elementsFromPoint(innerWidth * x, innerHeight * y)) { const c = rgba(getComputedStyle(e).backgroundColor); if (c[3] > .5 && !SKIP.test(e.tagName)) { const k = c.join(); n[k] = (n[k] || 0) + 1; if (!best || n[k] > n[best.join()]) best = c; break; } }
    return best || (getComputedStyle(document.documentElement).colorScheme.startsWith('dark') ? [28, 28, 30, 1] : [255, 255, 255, 1]);
  }
  const floats = e => { for (let p = e.offsetParent, i = 0; p && p !== document.body && i < 5; p = p.offsetParent, i++) if (p.hasAttribute('data-glc')) return false; else if (/fixed|sticky/.test(getComputedStyle(p).position) || getComputedStyle(p).position === 'absolute' && p.offsetHeight < innerHeight * .5) return true; return false; };
  // Decides what one element is. Only reads; the marks are put on afterwards, all at once.
  function judge(e) {
    const s = getComputedStyle(e), svg = e.ownerSVGElement || /^svg$/i.test(e.tagName), out = []; let orig = ''; const dim = c => pale ? lum(c) : 255 - lum(c); // 255 is the page's own background side, 0 its text side
    if (svg) { if (S.mode === 'search' && !solid.has(e.parentElement)) { const f = rgba(s.fill), k = rgba(s.stroke); if (f[3] > .1 && sat(f) < 50 && dim(f) < 150 && s.fill !== 'rgb(0, 0, 0)' || s.fill === 'rgb(0, 0, 0)' && (/^svg$/i.test(e.tagName) || e.hasAttribute('fill'))) out.push('fill'); if (k[3] > .1 && sat(k) < 50 && dim(k) < 150) out.push('stroke'); } else if (solid.has(e.parentElement)) solid.add(e); return [e, out, orig]; }
    const inside = solid.has(e.parentElement); if (inside) solid.add(e); const mine = S.mode === 'search' && (e.hasAttribute('data-glc') || e.matches(SITES[S.site].box)), boxed = !mine && S.mode === 'search' && e.closest(SITES[S.site].box); // already dressed by us: what it looks like now says nothing
    const bg = mine ? [0, 0, 0, 0] : rgba(s.backgroundColor), img = mine ? 'none' : s.backgroundImage, L = dim(bg), r = bg[3] > .03 || img !== 'none' ? e.getBoundingClientRect() : null, W = innerWidth, H = innerHeight, away = /absolute|fixed|sticky/.test(s.position), root = e === document.body || e === document.documentElement; let own = false;
    if (img.includes('url(') && r && (r.width > 90 && r.height > 50 || !r.width) && !root) own = true;
    if (boxed) { if (bg[3] > .03) out.push('clear'); } else if (bg[3] > .03 && !inside && !own) {
      const plain = sat(bg) < 62 && L > 196; if (plain) { const small = r.width && r.height <= 66 && r.width < 420, wide = r.width >= W * .84;
        if (/^(mark|em|span|b|strong)$/i.test(e.tagName) && sat(bg) > 18 && worded(e)) out.push('mark'); else if (away && (wide && r.height < 240 && r.height > 0) && s.position !== 'absolute') out.push('bar'); else if (away && !(wide && r.height > H * .7) && (!r.width || r.width >= 90 && r.height >= 44) || r.width > 280 && r.height >= 56 && r.width < W * .8 && parseFloat(s.borderTopLeftRadius) > 11 && floats(e)) out.push('pop');
        else if (small && (L < 253 || parseFloat(s.borderTopLeftRadius) > 7 && (s.borderTopWidth !== '0px' || s.boxShadow !== 'none'))) out.push('chip'); else if (L >= 251 || wide) out.push('clear'); else out.push('soft'); }
      else if (sat(bg) < 46 && L < 100 && r.width <= 34 && r.height <= 34 && (s.maskImage !== 'none' || s.webkitMaskImage !== 'none')) out.push('glyph'); else if (bg[3] > .3 && (sat(bg) >= 62 || L < 110)) own = true; else if (bg[3] > .3) out.push('soft');
    }
    if (img.includes('gradient') && !img.includes('url(') && !inside && (img.match(/(rgba?|oklch|color)\([^)]*\)/g) || []).map(rgba).some(c => dim(c) > 235 && sat(c) < 40 && c[3] > .3)) out.push('nograd');
    if (/^(mark|em|span|b|strong)$/i.test(e.tagName) && img.includes('gradient') && (img.match(/(rgba?|oklch|color)\([^)]*\)/g) || []).map(rgba).some(c => c[3] > .3 && dim(c) > 190 && sat(c) < 90)) { out.push('mark'); if (!out.includes('nograd')) out.push('nograd'); }
    tinted.delete(e); if (out.includes('soft')) { let p = e.parentElement; for (let i = 0; i < 9 && p && !tinted.has(p); i++) p = p.parentElement; if (p && tinted.has(p)) out[out.indexOf('soft')] = 'clear'; else tinted.add(e); } // one tint is enough, stacked ones turn muddy
    if (own) solid.add(e); if (inside || own) return [e, out, orig];
    for (const k of ['before', 'after']) { const q = getComputedStyle(e, '::' + k); if (q.content === 'none' || q.content === 'normal') continue; const c = rgba(q.backgroundColor), g = (q.backgroundImage.match(/(rgba?|oklch|color)\([^)]*\)/g) || []).map(rgba); const under = (() => { let p = e; for (let i = 0; i < 9 && p; i++, p = p.parentElement) if (tinted.has(p)) return true; return false; })(); if (q.backgroundImage.includes('conic-gradient') || g.some(x => x[3] > .3 && dim(x) > 225 && sat(x) < 62) || c[3] > .1 && dim(c) >= 251) out.push(k[0] + 'n'); else if (c[3] > .1 && sat(c) < 62 && dim(c) > 196) out.push(k[0] + (under ? 'n' : 'c')); else if (c[3] > .3 && sat(c) < 46 && dim(c) < 100 && Math.min(parseFloat(q.height) || 99, parseFloat(q.width) || 99) < 5) out.push(k[0] + 'e'); }
    if (!mine && (s.borderTopWidth !== '0px' || s.borderBottomWidth !== '0px' || s.borderLeftWidth !== '0px')) { const b = rgba(s.borderBottomWidth !== '0px' ? s.borderBottomColor : s.borderTopWidth !== '0px' ? s.borderTopColor : s.borderLeftColor); if (b[3] > .02 && sat(b) < 50) out.push(dim(b) > 90 ? 'line' : 'edge'); }
    if (worded(e)) { const c = rgba(s.color), t = dim(c); if (c[3] > .1) { if (sat(c) < 58) { if (t < 100) out.push('ink'); else if (t < 190) out.push('ink2'); } else if (pale ? c[2] > c[0] + 40 && c[2] >= c[1] : c[2] > c[0] + 25 && c[2] >= c[1]) out.push('link'); else { out.push('hue'); orig = s.color; } } }
    return [e, out, orig];
  }

  /* ---- ordinary websites ----
     The page's ground colour is looked at again and again, because many sites put their real colours on late or switch them. Surfaces that look just like
     the ground, however many boxes a site wraps itself in, let the theme through; cards stay mostly their own; everything else is left alone. */
  const seen = new WeakMap(), SHEETS = { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'aria-expanded', 'aria-selected', 'hidden', 'dark', 'theme', 'data-theme', 'data-mode', 'data-color-mode'] }; let hosts = new WeakSet(), shades = [], outer = null, beat = 0, looks = 0, soon = 0;
  const up = e => e.assignedSlot || e.parentElement || e.getRootNode()?.host || null, far = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2])), rootish = e => e === document.body || e === document.documentElement;
  const over_ = (c, b) => [0, 1, 2].map(i => c[i] * c[3] + b[i] * (1 - c[3])), stops = img => (img.match(/(rgba?|oklch|oklab|lab|lch|color)\([^)]*\)/g) || []).map(rgba);
  const enter = e => { const r = e.shadowRoot; if (r && !hosts.has(r)) { hosts.add(r); shades.push(r); eye?.observe(r, SHEETS); } return r; }; // pages built from parts that keep their insides apart
  const gather = (e, all) => { if (SKIP.test(e.tagName)) return; all.add(e); const r = enter(e); if (r) for (const k of r.children) dig(k, all); };
  const dig = (e, all) => { gather(e, all); if (e.childElementCount) for (const k of e.querySelectorAll('*')) gather(k, all); };
  const pile = (x, y, root = document) => { const out = []; for (const e of root.elementsFromPoint(x, y)) { if (e.getRootNode() !== root) continue; const r = e.shadowRoot; if (r) { if (!hosts.has(r)) { wait.add(e); later(); } out.push(...pile(x, y, r)); } out.push(e); } return out; };
  const grid = f => { for (const x of [.04, .22, .5, .78, .96]) for (const y of [.12, .37, .62, .88]) f(pile(innerWidth * x, innerHeight * y)); };

  // One flat colour for what an element is painted with, as the site meant it, or null
  const paintOf = (e, s) => { const k = /clear|pane|bar/.test(e.getAttribute('data-gl') || '') && seen.get(e); const c = k ? k.bg : rgba(s.backgroundColor); if (c[3] > .5) return c; const g = s.backgroundImage.includes('gradient') && !s.backgroundImage.includes('url(') ? stops(s.backgroundImage).filter(x => x[3] > .5) : []; return g.length && g.every(x => far(x, g[0]) < 110) ? [0, 1, 2].map(i => g.reduce((n, x) => n + x[i], 0) / g.length).concat(1) : null; };
  // A box made for one big moving or drawn thing, like a video in theatre mode
  const stage = (e, r) => { if (!e.childElementCount) return false; const w = Math.min(r.width, innerWidth * 1.2) * Math.min(r.height, innerHeight * 1.5); let n = 0; for (const m of e.querySelectorAll('video,canvas,iframe,img')) { if (++n > 60) break; const b = m.getBoundingClientRect(); if (b.width * b.height > w * .5) return true; } return false; };
  let inner = null; ipcRenderer.on('glass-inner', (_e, c) => { inner = Array.isArray(c) ? [...c, 1] : null; if (S?.mode === 'web') look(); }); // Word and the like: the colour comes from the frame their editor is in
  function floor() {
    if (inner) return inner;
    const root = document.documentElement, had = root.getAttribute('data-gl'); root.setAttribute('data-gl', 'm'); // ours off for a moment, so the page's own colour can be read
    // The page is what lies under all of it and behind its words. A video, a picture, a banner or a black stage can fill the window, but it is something on the page.
    const painted = [root, document.body].map(e => paintOf(e, getComputedStyle(e))), bare = !painted[0] && !painted[1], bottom = painted[0] || painted[1] || (getComputedStyle(root).colorScheme.startsWith('dark') ? [18, 18, 18, 1] : [255, 255, 255, 1]), // no colour at all is white paper
      W = innerWidth, H = innerHeight, T = Math.max(H, Math.min(root.scrollHeight, document.body.scrollHeight || H)), L = []; let any = null;
    const add = (c, k) => { let x = L.find(y => far(y.c, c) < 10); if (!x) L.push(x = { c, row: 0, spot: 0, word: 0 }); x[k]++; }, back = e => { for (let p = e, i = 0; p && i < 40; p = up(p), i++) { if (p === root) break; const c = paintOf(p, getComputedStyle(p)); if (c) return c; if (p === document.body) break; if (getComputedStyle(p).backgroundImage.includes('url(')) return null; } return bottom; };
    if (W > 40 && H > 40) {
      // Three witnesses: what the page is painted with from top to bottom, what is behind its words, and what the window shows right now.
      let spots = 0, words = 0, rows = 0, left = 1500; const strips = [], from = Math.max(0, -root.getBoundingClientRect().top);
      const walk = l => { for (const e of l) { if (left-- < 0) return; if (SKIP.test(e.tagName)) continue; const r = e.getBoundingClientRect(); if (r.width && r.width < W * .84) continue; const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' && !e.childElementCount) continue;
        if (r.height > 8 && !(s.position === 'fixed' && T > H * 1.4) && +s.opacity > .5) { const c = paintOf(e, s); if (c && !stage(e, r)) strips.push([r.top + from, r.bottom + from, c]); else if (!c && s.backgroundImage.includes('url(')) strips.push([r.top + from, r.bottom + from, null]); } walk(e.shadowRoot ? e.shadowRoot.children : e.children); } };
      if (painted[0] && painted[1]) { const b = document.body.getBoundingClientRect(); strips.push([b.top + from, b.bottom + from, painted[1]]); } walk(document.body.children); for (let i = 0; i < 40; i++) { const y = T * (i + .5) / 40; let c = bottom; for (const x of strips) if (x[0] <= y && x[1] >= y) c = x[2]; if (c) { add(c, 'row'); rows++; } }
      grid(l => { let one = null; for (const e of l) { if (SKIP.test(e.tagName)) { if (/^(IMG|VIDEO|CANVAS|IFRAME|PICTURE|EMBED|OBJECT)$/.test(e.tagName)) one = 1; if (one) break; continue; } if (rootish(e)) continue; const s = getComputedStyle(e), c = paintOf(e, s); if (!c) { if (s.backgroundImage.includes('url(')) { one = 1; break; } continue; } one = stage(e, e.getBoundingClientRect()) ? 1 : c; break; } one ||= bottom; if (one && one !== 1) { add(one, 'spot'); spots++; } });
      const w = document.createTreeWalker(document.body, 4), said = []; while (said.length < 4000 && w.nextNode()) if (/\S{2}/.test(w.currentNode.data)) said.push(w.currentNode.parentElement); // words from all of the page, not only from what is on screen
      for (let i = 0, step = Math.max(1, said.length / 110); i < said.length; i += step) { const e = said[Math.floor(i)]; if (!e || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(e.tagName)) continue; const r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 4 || r.right < 0 || r.left > W) continue; const c = back(e); if (c) { add(c, 'word'); words++; } }
      const score = x => (rows ? 1.2 * x.row / rows : 0) + (words ? x.word / words : 0) + (spots ? .8 * x.spot / spots : 0); any = L.sort((a, b) => score(b) - score(a))[0]?.c || bottom;
    } else any = bottom;
    if (had === null) root.removeAttribute('data-gl'); else root.setAttribute('data-gl', had);
    if (any && !(bare && any === bottom)) return any; let light = 0, dark = 0, n = 0; const w = document.createTreeWalker(document.body, 4); while (n < 120 && w.nextNode()) if (/\S/.test(w.currentNode.data) && w.currentNode.parentElement && !/^(SCRIPT|STYLE|NOSCRIPT)$/.test(w.currentNode.parentElement.tagName)) { n++; if (back(w.currentNode.parentElement) !== bottom) continue; const c = rgba(getComputedStyle(w.currentNode.parentElement).color); lum(c) > 150 ? light++ : dark++; } // nothing painted at all: the words tell
    return light > dark ? [28, 28, 30, 1] : bottom;
  }
  // A page that stands on a strong colour, all sky blue or bright green, is a picture of its own. The theme would only fight with it, so it stays out.
  const bold = () => S?.mode === 'web' && !!base && sat(base) > 92 && lum(base) > 45 && lum(base) < 232;
  function measure() { const b = floor(), p = lum(b) > 128; if (base && p === pale && far(b, base) < 12) return false; const had = !!base; base = b; pale = p; scheme = pale ? 'light' : 'dark'; put(); told = true; hello(); if (had) again(); return true; }
  const again = () => { if (S?.mode !== 'web') return; clearTimeout(soon); soon = setTimeout(() => { if (S && document.body) { wait.add(document.body); later(); } }, 120); };

  // Is there something of the page underneath, that would shine through?
  function lies(e, r) {
    const x0 = Math.max(0, r.left), x1 = Math.min(innerWidth, r.right), y0 = Math.max(0, r.top), y1 = Math.min(innerHeight, r.bottom); if (x1 - x0 < 4 || y1 - y0 < 4) return true;
    for (const x of [.15, .5, .85]) for (const y of [.1, .35, .6, .85]) { const l = pile(x0 + (x1 - x0) * x, y0 + (y1 - y0) * y), i = l.indexOf(e); if (i < 0) continue; for (const k of l.slice(i + 1)) { if (rootish(k)) break; if (k.contains(e) || e.contains(k)) continue; let p = e; while (p && p !== k) p = up(p); if (p === k) continue; if (/^(IMG|VIDEO|CANVAS|IFRAME|PICTURE)$/.test(k.tagName) || solid.has(k) || worded(k)) return true; } } return false;
  }
  // White that belongs to the content: the page of a book, a slide, a worksheet, a drawing board. It has the ground's colour, but it is a sheet of its own:
  // shaped like one, lying on something, or with things placed on it by hand. One hint is not enough, two are.
  const SHEET = /(^|[^a-z])(pages?|book|flip-?book|leaf|sheet|paper|slides?|canvas|art-?board|cover|spread|comic|worksheet|flash-?card|stage|whiteboard|poster|certificate)([^a-z]|$)/i, named = e => SHEET.test(((typeof e.className === 'string' ? e.className : '') + ' ' + e.id).replace(/([a-z])([A-Z])/g, '$1 $2'));
  const THUMB = /(page|slide|sheet|spread|scene)[a-z]*[-_ ]?(thumb|preview)/i, INSIDE = /page[-_ ]?(background|bg|number|num|label|content)/i, cls = e => typeof e.className === 'string' ? e.className : '';
  function paper(e, s, r) {
    if (r.width >= 44 && r.height >= 30 && r.width < 260 && r.width / r.height > .4 && r.width / r.height < 2.6 && THUMB.test(cls(e))) return true; // the little pages in a row under an editor
    if (r.width < 150 || r.height < 150 || r.width >= innerWidth * .84 && r.height >= innerHeight * .5 && r.height > r.width * 1.7 || r.width >= innerWidth * .97) return false; const k = r.width / r.height; if (k < .5 || k > 2.4) return false; let n = 0;
    for (let p = e, i = 0; p && i < 4 && !rootish(p); p = up(p), i++) { if (i && p.offsetWidth >= innerWidth * .84) break; if (named(p)) { n++; break; } }
    for (let p = e, i = 0; p && i < 5 && !rootish(p); p = up(p), i++) { const t = i ? getComputedStyle(p) : s; if (t.transformStyle === 'preserve-3d' || t.perspective !== 'none' || t.transform.startsWith('matrix3d')) { n++; break; } }
    const kids = [...e.children].slice(0, 60), q = e.childElementCount ? kids : [...(up(e)?.children || [])].filter(x => x !== e).slice(0, 60); let put_ = 0, pic = false; for (const c of q) { const t = getComputedStyle(c), b = c.getBoundingClientRect(); if (b.width < 8 || b.left < r.left - r.width * .4 || b.right > r.right + r.width * .4 || b.top > r.bottom || b.bottom < r.top) continue; if (t.position === 'absolute') put_++; if (/^(IMG|CANVAS|SVG)$/i.test(c.tagName) && b.width * b.height > r.width * r.height * .5) pic = true; } if (put_ > 1) n++; if (pic) n++; if (e.childElementCount && kids.some(c => INSIDE.test(cls(c)) || c.childElementCount < 4 && [...c.children].some(x => INSIDE.test(cls(x))))) n++; // it has a page number, or a background of its own
    { let edge = false; for (let p = e, i = 0; p && i < 3 && !rootish(p) && !edge; p = up(p), i++) { const b = i ? p.getBoundingClientRect() : r; if (Math.abs(b.width - r.width) > 24 || Math.abs(b.height - r.height) > 24) break; const t = i ? getComputedStyle(p) : s; edge = t.outlineStyle !== 'none' && parseFloat(t.outlineWidth) >= 1 && document.activeElement !== p; } if (edge) n++; } // a line drawn around it, with room for nothing in between
    if ([...(up(e)?.children || [])].slice(0, 40).some(x => x !== e && x.tagName === e.tagName && Math.abs(x.offsetWidth - e.offsetWidth) < 3 && Math.abs(x.offsetHeight - e.offsetHeight) < 3 && named(x))) n++; // the page next to it
    return n > 1 || n + (lies(e, r) ? 1 : 0) > 1;
  }
  const size = r => !r.width ? 0 : (r.width >= innerWidth * .84 ? 2 : 1) + (r.height >= innerHeight * .5 ? 2 : 0);
  const roles = new WeakMap(); // what each part was found to be, also while a whole batch is still being looked at
  function plain(e) {
    roles.delete(e);
    if (bold()) return [e, [], ''];
    const out = [], none = [e, out, ''], p = up(e); if (rootish(e)) return none; if (p && solid.has(p)) { solid.add(e); return none; } if (e.ownerSVGElement || /^svg$/i.test(e.tagName)) return none;
    const s = getComputedStyle(e), bg = rgba(s.backgroundColor), img = s.backgroundImage; if (bg[3] <= .03 && img === 'none') { seen.delete(e); return none; }
    const r = e.getBoundingClientRect(), W = innerWidth, H = innerHeight, wide = r.width >= W * .84, tall = r.height >= H * .5, z = +s.zIndex || 0, pos = s.position; seen.set(e, { bg, k: size(r), away: false });
    if (img.includes('url(') && (r.width > 90 && r.height > 50 || !r.width)) { // a picture stays, unless it is wallpaper the whole page stands on and its words can do without
      if (!(r.width >= W * .97 && r.height >= Math.max(H * .97, document.documentElement.scrollHeight * .9) && e.childElementCount && Math.abs(lum(rgba(s.color)) - lum(base)) > 120 && !/^(fixed|absolute)$/.test(pos))) { solid.add(e); return none; } out.push('clear', 'nograd'); return none; }
    if (img.includes('gradient') && !img.includes('url(') && wide && tall) { const l = stops(img); if (l.length && l.every(c => c[3] < .05 || far(over_(c, base), base) < 60)) out.push('nograd'); }
    if (bg[3] <= .03 || bg[3] < .86 && far(over_(bg, base), base) < 42) return none; // see-through already
    const d = far(over_(bg, base), base), near = d < 42 || Math.abs(lum(bg) - lum(base)) < 46 && sat(bg) < 60 && Math.abs(sat(bg) - sat(base)) < 45, same = d < 4;
    if (!near) { if (r.width * r.height > 2500 || !r.width) { solid.add(e); out.length = 0; } return none; }
    if (!/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.tagName) && paper(e, s, r)) { solid.add(e); return none; }
    const line = ['Top', 'Right', 'Bottom', 'Left'].filter(k => s[`border${k}Width`] !== '0px' && rgba(s[`border${k}Color`])[3] > .02).length > 2, lifted = line || s.boxShadow !== 'none'; let what;
    if (/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.tagName) || e.isContentEditable) what = 'panel';
    else if (/fixed|sticky/.test(pos) || pos === 'absolute' && (z > 0 || wide || tall)) { if (tall) seen.get(e).away = true; what = tall && !lies(e, r) ? (same || wide) && !lifted ? 'clear' : 'panel' : pos === 'absolute' && z <= 0 && !lifted ? same ? 'clear' : 'panel' : 'bar'; }
    else if (wide || same && !lifted) what = 'clear';
    else { what = 'panel'; if (!lifted) for (let q = p, i = 0; q && i < 12; q = up(q), i++) { const a = /pane/.test(roles.get(q)) && seen.get(q); if (a) { if (far(a.bg, bg) < 6 || tall && r.width > 160) what = 'clear'; break; } } if (what === 'panel' && tall && r.width > 50 && d < 30 && !lifted) { what = 'pane'; for (let q = p, i = 0; q && i < 12 && !rootish(q); q = up(q), i++) if (/pane/.test(roles.get(q))) { what = 'clear'; break; } } } // one sheet is enough, stacked ones turn solid
    out.unshift(what); roles.set(e, what); return [e, out, what === 'clear' ? '' : s.backgroundColor];
  }
  // Pages change without telling: something slides in, a menu opens, colours arrive late. So a few spots are checked now and then.
  function look() {
    if (S?.mode !== 'web' || !base || document.hidden || !document.body) return; if (measure() || bold()) return; const done = new Set(), ours = []; let n = 0; const check = l => { for (const e of l) { if (done.has(e) || rootish(e) || SKIP.test(e.tagName)) continue; done.add(e); const k = seen.get(e); if (solid.has(e)) { if (k) { const c = rgba(getComputedStyle(e).backgroundColor); if (far(c, k.bg) > 6 || Math.abs(c[3] - k.bg[3]) > .3) { wait.add(e); n++; } } continue; } const m = e.getAttribute('data-gl') || '', r = e.getBoundingClientRect(); if (k ? k.k !== size(r) || k.away && (lies(e, r) === m.includes('clear')) : rgba(getComputedStyle(e).backgroundColor)[3] > .03) { wait.add(e); n++; } else if (k && /clear|pane|bar/.test(m)) ours.push([e, m, k]); } }; grid(check); for (const x of [.04, .22, .5, .78, .96]) check(pile(innerWidth * x, 26));
    // A part that already carries our mark may have changed colour under it, like a bar that turns dark when a film starts. Marks off, look, marks on again before anything is drawn, with the page's own fades held still.
    for (const [e] of ours) e.setAttribute('data-gl', 'm'); const now = ours.map(([e]) => rgba(getComputedStyle(e).backgroundColor)); for (const [e, m] of ours) e.setAttribute('data-gl', m + ' m'); if (ours.length) void document.body.offsetHeight; ours.forEach(([e, m, k], i) => { e.setAttribute('data-gl', m); if (far(now[i], k.bg) > 6 && now[i][3] > .03 || Math.abs(now[i][3] - k.bg[3]) > .3) { wait.add(e); n++; } }); if (n) later();
  }
  const tick = () => { clearTimeout(beat); if (S?.mode !== 'web') return; look(); beat = setTimeout(tick, ++looks < 12 ? 400 : 1600); };

  const mark = l => { for (const [e, out, orig] of l) { const v = out.join(' '); if (v) { if (e.getAttribute('data-gl') !== v) e.setAttribute('data-gl', v); if (orig) e.style.setProperty('--gl-o', orig); } } };
  function flush() {
    raf = 0; if (!S || !document.body) return; if (own() && !R.lives.length) { wait.clear(); return; } if (!base && S.mode === 'web') { if (document.body.childElementCount === 0) return; measure(); } if (!base) { if (document.body.childElementCount === 0) return; base = ground(); pale = lum(base) > 128; scheme = pale ? 'light' : 'dark'; put(); } // measured first: after put() the page has no background of its own to look at
    const all = new Set(rest); rest = []; for (const e of wait) { wait.delete(e); if (!e.isConnected) continue; if (S.mode === 'web') { dig(e, all); if (all.size > 5000) break; continue; } if (!SKIP.test(e.tagName)) all.add(e); if (e.childElementCount) for (const k of e.querySelectorAll('*')) if (!SKIP.test(k.tagName)) all.add(k); if (all.size > 5000) break; }
    let l = [...all]; if (own()) { const v = R.lives; l = l.filter(e => v.some(x => x !== e && x.contains(e))); } if (S.mode === 'web' && l.length > 800) { rest = l.slice(700); l = l.slice(0, 700); } const marked = l.filter(e => e.hasAttribute('data-gl')); for (const e of marked) e.setAttribute('data-gl', 'm'); for (const e of l) solid.delete(e); const found = l.map(S.mode === 'web' ? plain : judge); if (marked.length) { const redo = new Set(marked); mark(found.map(([e, out, o]) => [e, redo.has(e) ? [...out, 'm'] : out, o])); void document.body.offsetHeight; } mark(found); for (const e of marked) if (e.getAttribute('data-gl') === 'm') e.removeAttribute('data-gl'); if (S.mode === 'search' && !own()) deal(); if (wait.size || rest.length) raf = requestAnimationFrame(flush);
    if (!told) { told = true; hello(); }
  }
  const later = () => { raf ||= requestAnimationFrame(flush); };
  const hello = () => { if (bold()) { ipcRenderer.sendToHost('glass', { mode: 'web', stay: true }); ipcRenderer.send('glass-base', base.slice(0, 3).map(Math.round)); return; } ipcRenderer.sendToHost('glass', { mode: S.mode, site: S.site || '', own: S.mode === 'search' && !!R?.mode, q: R?.query || '', pale: !!pale, host: location.host, base: base || S.mode === 'search' ? (base || [128, 128, 128]).slice(0, 3).map(Math.round) : null }); ipcRenderer.send('glass-base', S.mode === 'search' ? (S.dark ? [26, 24, 32] : [244, 241, 244]) : base ? base.slice(0, 3).map(Math.round) : null); };
  function put() { const old = sheet; sheet = webFrame.insertCSS(css(), { cssOrigin: 'user' }); if (old) webFrame.removeInsertedCSS(old); }

  /* ---- search results as cards ---- */
  function deal() {
    const site = SITES[S.site]; for (const e of document.querySelectorAll('[data-glc]')) if (!e.getAttribute('data-glc').includes('ai') && e.matches(site.ai)) e.setAttribute('data-glc', ('ai ' + e.getAttribute('data-glc')).trim()); // answers often arrive late
    for (const e of document.querySelectorAll(site.card)) { if (carded.has(e) || e.parentElement?.closest('[data-glc]')) continue; const r = e.getBoundingClientRect(); if (r.height < 26 || r.width < 120) continue; carded.add(e); const ai = e.matches(site.ai) || /^\s*(AI Overview|Search Assist|Copilot (Answer|Search))/.test(e.textContent.slice(0, 80)); e.style.setProperty('--gl-i', Math.min(12, deck++)); e.setAttribute('data-glc', (ai ? 'ai ' : '') + 'in'); setTimeout(() => e.isConnected && e.setAttribute('data-glc', e.getAttribute('data-glc').replace(' in', '').replace(/^in$/, '')), 1400); }
  }
  const linkOf = c => { const a = c?.querySelector(SITES[S.site].link); return a && /^https?:/.test(a.href) ? a.href : ''; };
  const go = (how, c) => { const u = linkOf(c); if (u) ipcRenderer.sendToHost('glass-open', how, u); };
  let bar = null, hot = null, sel = null, ptr = null, pf = 0;
  function tools(c) { // peek, side by side, new tab: floats on the corner of the card you point at
    if (!bar) {
      const host = document.createElement('div'), root = host.attachShadow({ mode: 'closed' }), sh = new CSSStyleSheet(); sh.replaceSync(`:host{all:initial;position:absolute!important;z-index:2147483000;transition:opacity .16s,transform .45s cubic-bezier(.2,1.5,.4,1)}:host([off]){opacity:0;pointer-events:none;transform:translateY(7px) scale(.94)}div{display:flex;gap:2px;padding:3px;border-radius:13px;background:var(--p);box-shadow:0 0 0 1px var(--l),0 10px 26px rgb(0 0 0/.24);backdrop-filter:blur(20px)}button{all:unset;display:flex;align-items:center;gap:6px;height:27px;padding:0 10px 0 8px;border-radius:10px;font:560 12px system-ui;color:var(--i);cursor:pointer;transition:background .15s}button:hover{background:var(--h)}button:active{transform:scale(.95)}button:focus-visible{outline:2px solid var(--a)}svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}`); root.adoptedStyleSheets = [sh];
      const box = document.createElement('div'), svg = d => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); for (const p of d) { const x = document.createElementNS('http://www.w3.org/2000/svg', 'path'); x.setAttribute('d', p); s.append(x); } return s; };
      for (const [how, name, d] of [['peek', 'Peek', ['M2.1 12.3a1 1 0 0 1 0-.6 10.8 10.8 0 0 1 19.8 0 1 1 0 0 1 0 .6 10.8 10.8 0 0 1-19.8 0', 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6']], ['split', 'Side by side', ['M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2', 'M12 3v18']], ['background', 'New tab', ['M5 12h14', 'M12 5v14']]]) { const b = document.createElement('button'); b.append(svg(d), name); b.addEventListener('click', ev => { if (ev.isTrusted) { ev.stopPropagation(); go(how, hot); } }); box.append(b); }
      root.append(box); bar = host; document.documentElement.append(host);
    }
    if (!c || !linkOf(c)) { bar.setAttribute('off', ''); return; } for (const [k, v] of [['--p', 'pop'], ['--l', 'line'], ['--i', 'ink'], ['--h', 'chip2'], ['--a', 'acc']]) bar.style.setProperty(k, `var(--gl-${v})`);
    const r = c.getBoundingClientRect(); bar.style.top = r.top + scrollY - 17 + 'px'; bar.style.left = r.right + scrollX - 270 + 'px'; bar.removeAttribute('off');
  }
  const still = c => { for (const k of ['--gl-x', '--gl-y', '--gl-rx', '--gl-ry']) c.style.removeProperty(k); };
  function point() {
    pf = 0; if (!S || !ptr) return; const e = ptr; ipcRenderer.sendToHost('glass-move', e.clientX / innerWidth, e.clientY / innerHeight); if (S.mode !== 'search' || e.onBar) return;
    const c = e.target.closest?.('[data-glc]'); if (c !== hot) { if (hot) still(hot); hot = c; tools(c); } if (!c) return; const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; c.style.setProperty('--gl-x', x + 'px'); c.style.setProperty('--gl-y', y + 'px');
    if (r.height < 300 && !S.calm) { c.style.setProperty('--gl-ry', ((x / r.width - .5) * 2.2).toFixed(2) + 'deg'); c.style.setProperty('--gl-rx', ((.5 - y / r.height) * 1.8).toFixed(2) + 'deg'); }
  }
  addEventListener('pointermove', e => { ptr = { clientX: e.clientX, clientY: e.clientY, target: e.target, onBar: !!bar && e.composedPath().includes(bar) }; // the path is gone once the event is over
    if (S) pf ||= requestAnimationFrame(point); }, { passive: true, capture: true });
  document.addEventListener('pointerleave', () => { if (hot) { still(hot); hot = null; tools(null); } if (S) ipcRenderer.sendToHost('glass-move', -1, -1); });
  addEventListener('pointerdown', e => { if (S && e.isTrusted && !e.target.closest?.('a,button,input,textarea,select,[role=button],[contenteditable],video')) ipcRenderer.sendToHost('glass-tap', e.clientX / innerWidth, e.clientY / innerHeight); }, { passive: true, capture: true });
  // Something light that only shows while you point at it would hide light words, so it is caught when you do.
  addEventListener('pointerover', e => { if (S?.mode !== 'search') return; requestAnimationFrame(() => { let k = e.target; for (let i = 0; i < 5 && k?.nodeType === 1; i++, k = k.parentElement) { if (/pop|bar|chip|soft|clear|hov|mark/.test(k.getAttribute('data-gl') || '') || solid.has(k) || k.hasAttribute('data-glc')) continue; const c = rgba(getComputedStyle(k).backgroundColor); if (c[3] > .3 && sat(c) < 62 && (pale ? lum(c) : 255 - lum(c)) > 196) k.setAttribute('data-gl', ((k.getAttribute('data-gl') || '') + ' hov').trim()); } }); }, { passive: true, capture: true });
  // J and K walk through the results, Enter opens, P peeks, S puts it side by side.
  addEventListener('keydown', e => {
    if (S?.mode !== 'search' || !e.isTrusted || e.metaKey || e.ctrlKey || e.altKey) return; const a = e.composedPath()[0]; if (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return; const k = e.key.toLowerCase(), list = [...document.querySelectorAll('[data-glc]')].filter(linkOf);
    if (k === 'j' || k === 'k') { const i = list.indexOf(sel), n = list[Math.max(0, Math.min(list.length - 1, i < 0 ? 0 : i + (k === 'j' ? 1 : -1)))]; if (!n) return; sel?.setAttribute('data-glc', sel.getAttribute('data-glc').replace(/ ?sel/, '')); sel = n; n.setAttribute('data-glc', (n.getAttribute('data-glc') + ' sel').trim()); n.scrollIntoView({ block: 'center', behavior: S.calm ? 'instant' : 'smooth' }); }
    else if (sel?.isConnected && k === 'p') go('peek', sel); else if (sel?.isConnected && k === 's') go('split', sel); else if (sel?.isConnected && k === 'enter' && a === document.body) go('here', sel); else return; e.preventDefault(); e.stopImmediatePropagation();
  }, true);
  addEventListener('scroll', () => { if (S) ipcRenderer.sendToHost('glass-scroll', scrollY); }, { passive: true });

  // Search pages: Glide's own page first, our bar over theirs when it can't be read, or theirs as it was when somebody asks for that.
  function answer(what, el) {
    if (what === 'live') { wait.add(el); return later(); } if (what === 'drawn') return; if (what === 'off') { end(true); R.show('off'); return; }
    base = pale = null; R.show(what); if (!eye) begin(); put(); hello(); if (document.body) { wait.add(document.body); later(); }
  }
  function begin() {
    told = false; const root = document.documentElement; if (document.body) wait.add(document.body); if (S.mode === 'search' && R && !R.mode) { R.start(S, answer); put(); hello(); }
    if (S.mode === 'web') { put(); hello(); looks = 0; beat = setTimeout(tick, 400); } // the theme is there from the first moment, not only once the page has arrived
    eye = new MutationObserver(l => { for (const m of l) { if (m.type === 'attributes') { if (m.target !== document.body && m.target !== root && wait.size < 600) wait.add(m.target); } else for (const n of m.addedNodes) if (n.nodeType === 1 && n !== bar && n.localName !== 'glide-page') wait.add(n); } if (wait.size) later(); });
    eye.observe(root || document, SHEETS); later();
    if (S.mode === 'web') { outer = new MutationObserver(l => { if (l.some(m => m.attributeName !== 'data-gl')) { clearTimeout(beat); looks = Math.min(looks, 8); beat = setTimeout(tick, 60); } }); const all = () => { for (const e of [document.documentElement, document.body]) if (e) outer?.observe(e, { attributes: true }); }; all(); if (!document.body) addEventListener('DOMContentLoaded', all, { once: true }); }
  }
  function end(soft) { if (!soft) R?.stop(); eye?.disconnect(); eye = null; if (sheet) webFrame.removeInsertedCSS(sheet); sheet = null; wait.clear(); rest = []; for (const e of document.querySelectorAll('[data-gl]')) { e.removeAttribute('data-gl'); solid.delete(e); } for (const e of document.querySelectorAll('[data-glc]')) { e.removeAttribute('data-glc'); carded.delete(e); still(e); } for (const r of shades) for (const e of r.querySelectorAll('[data-gl]')) { e.removeAttribute('data-gl'); solid.delete(e); } shades = []; hosts = new WeakSet(); outer?.disconnect(); outer = null; clearTimeout(beat); clearTimeout(soon); bar?.remove(); bar = hot = sel = null; base = pale = null; deck = 0; ipcRenderer.sendToHost('glass', null); ipcRenderer.send('glass-base', null); }
  if (S) begin(); else ipcRenderer.sendToHost('glass', null);
  const fresh = () => { const was = S; S = ipcRenderer.sendSync('glass', location.href); if (was && (!S || S.mode !== was.mode || S.site !== was.site)) end(); if (!S) return; if (!eye) { if (!R?.mode || S.mode !== 'search') begin(); } else { const moved = S.mode === 'search' && R?.update(S); if (moved) { base = pale = null; if (wrap() && document.body) { wait.add(document.body); later(); } } put(); if (base || R?.mode) hello(); if (S.mode === 'web') { looks = 0; again(); tick(); } } };
  ipcRenderer.on('glass', fresh); addEventListener('pageshow', e => { if (e.persisted) fresh(); }); addEventListener('load', () => { if (S && document.body) { later(); setTimeout(() => { if (S) { wait.add(document.body); later(); } }, 1200); } });
  document.addEventListener('load', e => { if (e.target.tagName === 'LINK') again(); }, true); addEventListener('resize', again); let still_ = 0; addEventListener('scroll', () => { if (S?.mode === 'web') { clearTimeout(still_); still_ = setTimeout(look, 220); } }, { passive: true, capture: true }); addEventListener('transitionend', e => { if (S?.mode === 'web' && e.isTrusted && seen.get(e.target)?.away) { clearTimeout(still_); still_ = setTimeout(look, 60); } }, true);
  let here = location.href; setInterval(() => { if (location.href !== here) { here = location.href; fresh(); } }, 1000); // sites that change address without loading a page
})();

/* ---- passwords: noticing sign-in boxes ----
   Tells Glide where a sign-in box is and what was typed when somebody signs in, and fills one in when told to. The list of accounts is drawn by Glide's own
   window on top of the page, so a page can neither see it, click it nor dress it up. Only the page itself, never a frame inside it. */
(() => {
  if (!/^https?:$/.test(location.protocol)) return;
  const send = (what, o) => ipcRenderer.send('vault', what, o), KIND = /^(text|email|tel|url|search|)$/, NEW = /sign.?up|regist|create|join|new.?account|new.?pass|inscri|anmeld.*neu/i;
  let field = null, typed = new WeakSet(), sent = '', waiting = 0, shown = false; const mine = new WeakSet();
  const seen = e => { if (!e?.isConnected || e.disabled) return false; const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 24 && r.height > 8 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > .05; };
  const deep = (root = document, out = []) => { for (const e of root.querySelectorAll('input')) out.push(e); for (const e of root.querySelectorAll('*')) if (e.shadowRoot) deep(e.shadowRoot, out); return out; };
  const isPass = e => e?.type === 'password' || mine.has(e), inputs = () => deep().filter(seen);
  const scope = e => e.form || (() => { let p = e; for (let i = 0; i < 8 && p.parentElement; i++) { p = p.parentElement; if (p.querySelectorAll('input[type=password]').length && p.querySelectorAll('input').length > 1) return p; } return e.getRootNode(); })();
  const namer = e => e && !isPass(e) && KIND.test(e.type) && !/search|otp|one-time|code|captcha/i.test([e.autocomplete, e.name, e.id, e.type, e.getAttribute('role')].join(' ')), says = e => /user|email|e-mail|login|account|phone|identifier|benutz|correo|usuario/i.test([e.autocomplete, e.name, e.id, e.type, e.placeholder, e.getAttribute('aria-label')].join(' '));
  function group(e) { // the boxes that belong together
    const box = scope(e), l = [...box.querySelectorAll('input')].filter(seen), pass = l.filter(isPass), i = pass.length ? l.indexOf(pass[0]) : l.length, before = l.slice(0, i).filter(namer), user = before.filter(says).pop() || before.pop() || null;
    const fresh = pass.length > 1 || pass.some(p => /new-password/.test(p.autocomplete)) || pass.length && !pass.some(p => /current-password/.test(p.autocomplete)) && NEW.test([box.id, box.name, box.getAttribute?.('action'), location.pathname, ...[...box.querySelectorAll('button,input[type=submit]')].map(b => b.textContent || b.value)].join(' ').slice(0, 600)); return { user, pass, fresh: !!fresh, current: pass.find(p => /current-password/.test(p.autocomplete)) || (pass.length > 2 ? pass[0] : null) };
  }
  const place = e => { const r = e.getBoundingClientRect(), W = innerWidth, H = innerHeight; return [r.left / W, r.top / H, r.right / W, r.bottom / H]; };
  function offer(e) {
    if (!seen(e) || !(isPass(e) || namer(e))) return; const g = group(e), alone = !g.pass.length; if (alone && !(says(e) && /user|email/i.test(e.autocomplete + e.type + e.name + e.id))) return;
    field = e; shown = true; send('field', { rect: place(e), fresh: g.fresh && isPass(e) && e !== g.current, alone, user: (g.user?.value || '').slice(0, 300), max: e.maxLength > 0 ? e.maxLength : 0 });
  }
  const hide = () => { if (shown) { shown = false; send('hide'); } };
  addEventListener('focusin', e => { const x = e.composedPath()[0]; if (x?.tagName === 'INPUT' && document.hasFocus()) offer(x); }, true);
  addEventListener('pointerdown', e => { const x = e.composedPath()[0]; if (!e.isTrusted) return; if (x?.tagName === 'INPUT') setTimeout(() => x === x.getRootNode().activeElement && offer(x), 40); else if (x !== field) hide(); }, true);
  addEventListener('focusout', () => setTimeout(() => { if (document.hasFocus() && document.activeElement !== field) hide(); }, 60), true); addEventListener('scroll', hide, { passive: true, capture: true }); addEventListener('resize', hide);

  // Signing in: what was typed goes to Glide, which only asks to save it once the box is gone (so not after a wrong password).
  const gone = () => { clearInterval(waiting); let n = 0; waiting = setInterval(() => { if (!inputs().some(isPass)) { clearInterval(waiting); send('gone'); } else if (++n > 24) clearInterval(waiting); }, 400); };
  function took(from) {
    const all = inputs(), src = from && (isPass(from) || typed.has(from)) ? from : all.find(e => isPass(e) && typed.has(e)) || all.find(e => typed.has(e)); if (!src) return; const g = group(src), full = g.pass.filter(p => p.value && p !== g.current), p = full.find(x => typed.has(x)) || full[0] || g.pass.find(x => x.value), user = (g.user?.value || (!g.pass.length && namer(src) && says(src) ? src.value : '')).slice(0, 300);
    if (!p) { if (user) send('user', { user }); return; } if (g.fresh && full.length > 1 && full[0].value !== full[1].value || !typed.has(p)) return; const k = user + '\n' + p.value; if (k !== sent) { sent = k; send('typed', { user, password: p.value.slice(0, 1000), fresh: g.fresh }); } gone();
  }
  addEventListener('input', e => { const x = e.composedPath()[0]; if (x?.tagName === 'INPUT' && e.isTrusted) { typed.add(x); if (isPass(x) && x.value) hide(); } }, true);
  addEventListener('keydown', e => { const x = e.composedPath()[0]; if (!e.isTrusted) return; if (shown && x === field && (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Escape' || e.key === 'Enter' && !x.value)) { send('key', { key: e.key }); if (e.key !== 'Enter') e.preventDefault(); else { e.preventDefault(); e.stopImmediatePropagation(); } return; } if (e.key === 'Enter' && x?.tagName === 'INPUT') took(x); }, true);
  addEventListener('submit', e => took(e.target?.querySelector?.('input[type=password]')), true);
  addEventListener('click', e => { if (e.isTrusted && e.composedPath().slice(0, 6).some(x => x.matches?.('button,input[type=submit],input[type=button],[role=button],a'))) took(); }, true);
  const start = () => setTimeout(() => send('ready', { pass: inputs().some(isPass) }), 700); if (document.readyState === 'complete') start(); else addEventListener('load', start);

  const put = (e, v) => { if (!e || !v) return; e.focus({ preventScroll: true }); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, e.maxLength > 0 ? v.slice(0, e.maxLength) : v); for (const t of ['input', 'change']) e.dispatchEvent(new Event(t, { bubbles: true, composed: true })); typed.add(e); if (typeof e.animate === 'function' && !matchMedia('(prefers-reduced-motion: reduce)').matches) e.animate([{ boxShadow: '0 0 0 3px oklch(.72 .14 230 / .55)' }, { boxShadow: '0 0 0 9px oklch(.72 .14 230 / 0)' }], { duration: 650, easing: 'ease-out' }); };
  ipcRenderer.on('vault-fill', (_e, { user, password, fresh, from }) => {
    if (from !== location.origin || !seen(field)) return; const g = group(field), at = field; if (fresh) { for (const p of g.pass) if (p !== g.current) { mine.add(p); put(p, password); } } else { if (g.user && user && g.user.value !== user) put(g.user, user); else if (!g.pass.length && namer(at)) put(at, user); const p = g.current || g.pass[0]; if (p) { mine.add(p); put(p, password); } } shown = false;
  });
})();

/* ---------- a heavy page, made lighter (see ui/smooth.js) ----------
   Everything far above or below what you can see rests: the browser skips laying it out, drawing it and playing its animations until you get near. Nothing may move or go missing because of
   it, so each piece keeps its exact size, anything that could stick out or is in use is left alone, and whatever turns out to shift the page is put back at once. */
if (process.isMainFrame && /^https?:$/.test(location.protocol)) (() => {
  const say = (n, a) => ipcRenderer.sendToHost(n, a), wait = ms => new Promise(r => setTimeout(r, ms)), rest = new Map(), clips = new Set(), cant = new WeakSet(); let on = false, io = null, vio = null, later = 0, tick = 0, seenH = 0, seenN = 0, turn = 0;
  // long pauses, counted only while somebody looks at the page
  let lag = 0, from = 0; try { new PerformanceObserver(l => { if (document.visibilityState !== 'visible') return; const now = performance.now(); if (now - from > 6000) { lag = 0; from = now; } for (const e of l.getEntries()) lag += e.duration; if (lag > 1500) { say('light-lag', Math.round(lag)); lag = 0; from = now; } }).observe({ type: 'longtask' }); } catch { /* not here */ }

  const px = v => parseFloat(v) || 0, back = e => { const o = rest.get(e); if (!o) return; rest.delete(e); io?.unobserve(e); for (const [k, v, p] of o) v ? e.style.setProperty(k, v, p) : e.style.removeProperty(k); if (o.bare && !e.getAttribute('style')) e.removeAttribute('style'); };
  const far = r => r.bottom < -innerHeight * 1.3 || r.top > innerHeight * 2.3, SKIP = /^(SCRIPT|STYLE|LINK|META|TEMPLATE|NOSCRIPT|SVG|CANVAS|IFRAME|VIDEO|AUDIO|IMG|PICTURE|OBJECT|EMBED|INPUT|TEXTAREA|SELECT|TABLE|DIALOG|BR|HR)$/i, BOX = /^(block|flow-root|flex|grid|list-item)$/;
  function inside(e, out = [], cap = 2500) { for (const d of e.querySelectorAll('*')) { if (out.length > cap) return out; out.push(d); if (d.shadowRoot) inside(d.shadowRoot, out, cap); } if (e.shadowRoot) inside(e.shadowRoot, out, cap); return out; }
  function calm(e, sel) { // can this whole piece rest without anybody noticing?
    if (e.isContentEditable || e.contains(document.activeElement) && document.activeElement !== document.body || sel?.containsNode(e, true)) return false; const l = inside(e); if (l.length < 4 || l.length > 2500) return false; const reset = new Set(), names = v => v === 'none' ? [] : v.split(/\s+/).filter(x => !/^-?\d+$/.test(x)); for (const n of names(getComputedStyle(e).counterReset)) reset.add(n); // numbers that are counted across pieces would start over
    for (const d of l) { if (d.isContentEditable || (d.tagName === 'VIDEO' || d.tagName === 'AUDIO') && !d.paused && !d.muted) return false; const c = getComputedStyle(d); for (const n of names(c.counterReset)) reset.add(n); if (c.display !== 'list-item' && names(c.counterIncrement).some(n => !reset.has(n))) return false; if (/^(fixed|sticky|absolute)$/.test(c.position)) { const r = d.getBoundingClientRect(); if (c.position !== 'absolute' && (r.width || r.height)) return false; if (r.width && r.height && !far(r)) return false; } } return true;
  }
  async function scan(again = 0) {
    const me = ++turn; for (const e of [...rest.keys()]) if (!e.isConnected) { rest.delete(e); io.unobserve(e); } if (!on || document.visibilityState !== 'visible' || !document.body) return; seenH = document.documentElement.scrollHeight; seenN = document.getElementsByTagName('*').length;
    const found = new Map(), todo = [document.body], s = getSelection(), sel = s && !s.isCollapsed ? s : null; let t = performance.now(), n = 0;
    while (todo.length && n < 6000 && rest.size + found.size < 4000) {
      if (performance.now() - t > 7) { await wait(12); if (me !== turn || !on) return; t = performance.now(); }
      const p = todo.pop(), pc = getComputedStyle(p); if (pc.columnCount !== 'auto' || pc.columnWidth !== 'auto' || p.isContentEditable) continue; const items = [];
      for (const e of p.children) {
        n++; if (rest.has(e) || SKIP.test(e.tagName) || !(e instanceof HTMLElement)) continue; const c = getComputedStyle(e); if (c.display === 'none') continue; if (c.display === 'contents') { todo.push(e); continue; } if (c.contentVisibility !== 'visible') continue; const r = e.getBoundingClientRect(); if (!r.height && !e.childElementCount) continue;
        if (far(r) && r.height >= 60 && r.height < innerHeight * 1.6 && BOX.test(c.display) && c.position !== 'fixed' && c.position !== 'sticky' && c.float === 'none' && c.contain === 'none' && !cant.has(e) && calm(e, sel)) {
          const bb = c.boxSizing === 'border-box', h = px(c.height) - (bb ? px(c.paddingTop) + px(c.paddingBottom) + px(c.borderTopWidth) + px(c.borderBottomWidth) : 0), w = px(c.width) - (bb ? px(c.paddingLeft) + px(c.paddingRight) + px(c.borderLeftWidth) + px(c.borderRightWidth) : 0); if (h > 0 && w > 0) items.push([e, w, h]);
        } else if (e.childElementCount) todo.push(e);
      }
      if (items.length) found.set(p, items);
    }
    if (me !== turn || !on || !found.size) return;
    // All at once: measure, rest, measure again. What changed its own size goes back first, then the groups that made the box around them change, and if anything still isn't where it was, everything.
    // A piece that can't rest as a whole is looked into next time, because the pieces inside it often can.
    const spot = e => { const r = e.getBoundingClientRect(); return [r.top, r.height, r.left, r.width]; }, off = (a, b) => a.some((v, i) => Math.abs(v - b[i]) > .6), size = (a, b) => Math.abs(a[1] - b[1]) > .6 || Math.abs(a[3] - b[3]) > .6, L = [...found].map(([p, l]) => ({ p, l, at: spot(p), h: p.scrollHeight, items: l.map(([e]) => spot(e)) })); let failed = 0;
    for (const { l } of L) for (const [e, w, h] of l) { const o = ['content-visibility', 'contain-intrinsic-size'].map(k => [k, e.style.getPropertyValue(k), e.style.getPropertyPriority(k)]); o.bare = !e.hasAttribute('style'); rest.set(e, o); e.style.setProperty('contain-intrinsic-size', `${w}px ${h}px`); e.style.setProperty('content-visibility', 'auto'); }
    const no = e => { if (rest.has(e)) { back(e); cant.add(e); failed++; } }, wrong = () => L.some(g => off(g.at, spot(g.p)) || g.h !== g.p.scrollHeight || g.l.some(([e], k) => off(g.items[k], spot(e))));
    for (const e of L.flatMap(g => g.l.filter(([e], k) => size(g.items[k], spot(e))).map(([e]) => e))) no(e);
    if (wrong()) { // edges between neighbours that used to melt into each other: go through the groups one at a time, from the top
      const gap = g => { const a = g.items, b = g.l.map(([e]) => spot(e)), y = b.map((v, k) => v[0] - a[k][0]), d = [Math.abs(y[0] - (spot(g.p)[0] - g.at[0])) > .6 ? 0 : -1, ...y.map((v, k) => k && Math.abs(v - y[k - 1]) > .6 ? k : -1)].filter(k => k >= 0); return { d, tall: Math.abs(spot(g.p)[1] - g.at[1]) > .6 }; };
      const bad = L.map(g => [g, gap(g)]); for (const [g, { d }] of bad) for (const k of d) { no(g.l[k][0]); if (k) no(g.l[k - 1][0]); } if (wrong()) for (const g of [...L].reverse()) if (Math.abs(spot(g.p)[1] - g.at[1]) > .6 || g.h !== g.p.scrollHeight) for (const [e] of g.l) no(e); // the deepest ones come last in the list
    }
    if (wrong()) for (const { l } of L) for (const [e] of l) no(e);
    for (const l of found.values()) for (const [e] of l) if (rest.has(e)) io.observe(e);
    if (failed && again < 3) await scan(again + 1);
  }
  function films() { for (const v of document.querySelectorAll('video')) if (!clips.has(v) && !v.paused && (v.muted || !v.volume) && !v.srcObject && document.pictureInPictureElement !== v && far(v.getBoundingClientRect())) { clips.add(v); v.pause(); vio.observe(v); } }
  const frames = ms => new Promise(r => { let n = 0; const t0 = performance.now(), stop = setTimeout(() => r(null), ms + 1500); requestAnimationFrame(function f(t) { n++; if (t - t0 < ms) requestAnimationFrame(f); else { clearTimeout(stop); r(Math.round(n / (t - t0) * 1000)); } }); });
  const soon = (ms = 500) => { clearTimeout(later); later = setTimeout(() => { scan(); films(); }, ms); }, moved = () => soon(), sized = () => { for (const e of [...rest.keys()]) back(e); soon(900); }, shown = () => document.visibilityState === 'visible' && soon();
  function stop() { on = false; turn++; clearTimeout(later); clearInterval(tick); removeEventListener('scroll', moved, true); removeEventListener('resize', sized); document.removeEventListener('visibilitychange', shown); for (const e of [...rest.keys()]) back(e); io?.disconnect(); vio?.disconnect(); for (const v of clips) if (v.isConnected && v.paused) v.play().catch(() => {}); clips.clear(); }
  async function begin(deep) {
    if (on) return; on = true; const before = await frames(900); if (!on) return; say('light-go');
    io = new IntersectionObserver(l => { for (const x of l) if (x.isIntersecting) back(x.target); }, { rootMargin: '100% 100%', scrollMargin: '100% 100%' }); vio = new IntersectionObserver(l => { for (const x of l) if (x.isIntersecting && clips.delete(x.target)) { vio.unobserve(x.target); x.target.play().catch(() => {}); } }, { rootMargin: '60% 0px' });
    if (deep) { await scan(); films(); addEventListener('scroll', moved, { passive: true, capture: true }); addEventListener('resize', sized); document.addEventListener('visibilitychange', shown); tick = setInterval(() => { if (document.visibilityState === 'visible' && (document.documentElement.scrollHeight !== seenH || Math.abs(document.getElementsByTagName('*').length - seenN) > 60)) soon(0); }, 4000); }
    const did = rest.size, vids = clips.size; await wait(500); const after = await frames(900); if (!on) return; if (before && after && before < 50 && after < before * .75) { stop(); return say('light-did', { rested: 0, clips: 0, before, after: before }); } // it didn't help, so it goes
    say('light-did', { rested: did, clips: vids, before, after });
  }
  ipcRenderer.on('light', (_e, go, deep) => { if (go) begin(!!deep); else stop(); });
})();
