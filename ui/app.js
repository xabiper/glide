'use strict';
/* Glide's interface. Tabs live in spaces; each open page is a <webview> that is never moved in the DOM (moving reloads it), only positioned. */
const PRIVATE = glide.isPrivate, stage = $('#stage'), side = $('#side'), track = $('#track'), start = $('#start');
const uid = () => Math.random().toString(36).slice(2, 10);
const T = new Map(); let S, HIST = [], INFO = {}, peek = null, over = false, closed = [], downloads = [], booted = false;
const SPACE_ICONS = 'house graduation-cap hammer gamepad-2 music heart star flame leaf rocket palette coffee code car sparkles cloud'.split(' ');

const DEFAULTS = () => ({
  v: 2, wall: true, cur: 'a', collapsed: false, sideW: 252, bookmarks: [], zaps: {}, dims: {}, downloads: [],
  settings: { engine: 'Google', theme: 'system', adblock: true, allowSites: [], suggest: true, sleepMin: 30, calm: false, name: '', closeFx: 'Shatter', ambient: true, intro: true, sounds: true, soundVol: .6, keys: 'Off', look: 'Glide', songBox: false, mini: true },
  shortcuts: [['YouTube', 'https://www.youtube.com/'], ['Roblox Create', 'https://create.roblox.com/'], ['Google', 'https://www.google.com/'], ['GitHub', 'https://github.com/'], ['Wikipedia', 'https://en.wikipedia.org/']].map(([title, url]) => ({ title, url })),
  spaces: PRIVATE ? [{ id: 'a', name: 'Incognito', icon: 'hat-glasses', h: 280, tabs: [], active: null }]
    : [{ id: 'a', name: 'Home', icon: 'house', h: 232, tabs: [], active: null }, { id: 'b', name: 'School', icon: 'graduation-cap', h: 152, tabs: [], active: null }, { id: 'c', name: 'Builds', icon: 'hammer', h: 48, tabs: [], active: null }],
});

/* ---------- saving ---------- */
const debounce = (f, ms) => { let t; return () => { clearTimeout(t); t = setTimeout(f, ms); }; };
const packed = () => ({ ...S, downloads: downloads.filter(d => d.state !== 'active' && d.state !== 'paused').slice(0, 60), spaces: S.spaces.map(s => ({ ...s, el: undefined, active: T.get(s.active)?.mus ? s.tabs.find(id => Music.is(T.get(id))) || null : s.active, tabs: s.tabs.filter(id => !T.get(id).mus).map(id => { const t = T.get(id); return { id, url: t.url, title: t.title, icon: t.icon, pinned: t.pinned }; }) })) });
const saveNow = () => { if (booted && !PRIVATE) { glide.save(JSON.parse(JSON.stringify(packed()))); Sync.touch(); } };
const save = debounce(saveNow, 500), saveHist = debounce(() => { if (PRIVATE) return; glide.saveHistory(HIST); Sync.touch(); }, 1500);
addEventListener('pagehide', saveNow);
// White blossom is a light theme through and through: while you are in its space all of Glide is light, whatever the setting says
let shaded = ''; const shade = () => PRIVATE || Pepper.on() ? 'dark' : worldOf(space()) === 'whiteblossom' ? 'light' : S.settings.theme;
const pushSettings = () => { shaded = shade(); glide.settings({ adblock: S.settings.adblock, allowSites: S.settings.allowSites, theme: shaded, keys: S.settings.keys !== 'Off', look: S.settings.look, name: S.settings.name || INFO.user || '', cheats: Cheats.cfg() }); CALM = S.settings.calm || matchMedia('(prefers-reduced-motion: reduce)').matches; document.body.classList.toggle('calm', CALM); if (typeof Glass !== 'undefined') Glass.push(); };

/* ---------- lookups ---------- */
const space = (id = S.cur) => S.spaces.find(s => s.id === id);
const active = () => T.get(space().active) || null;
const target = () => peek || active();           // the page that commands act on
const isStart = t => !t || t.atStart || !t.url;
const byWc = id => [...T.values(), ...(peek ? [peek] : [])].find(t => t.wcId === id);
const live = t => t && t.wv && t.ready && !isStart(t);
const run = (t, code, gesture = false) => live(t) ? t.wv.executeJavaScript(code, gesture).catch(() => null) : Promise.resolve(null);

/* where the pointer last was, for effects that start under it */
let PX = null, PY = null; addEventListener('pointermove', e => { PX = e.clientX; PY = e.clientY; }, true); addEventListener('pointerdown', e => { PX = e.clientX; PY = e.clientY; }, true);
const worldOf = s => Pepper.on() ? 'pepper' : s.world || (PRIVATE ? 'void' : WORLDS.names[Math.max(0, S.spaces.indexOf(s)) % WORLDS.names.length]);
const paintWorld = () => $('#world-b').replaceChildren(icon('palette'), WORLDS[worldOf(space())].label);
const pickWorld = (s, n) => { World.tooSlow = false; if (n !== 'pepper') Pepper.turn(false); s.world = n; if (WORLDS[n].h !== undefined) s.h = WORLDS[n].h; if (s.id === S.cur) hue(); paintDots(); save(); }; // the new themes bring their own colour; it can still be changed after
const worldPicks = s => h('div.worlds', {}, WORLDS.names.map(n => h('button', { className: n === worldOf(s) ? 'on' : '', onclick: e => { pickWorld(s, n); $$('.worlds .on').forEach(x => x.classList.remove('on')); e.currentTarget.classList.add('on'); } }, h('span.w-' + n), WORLDS[n].label)));

/* ---------- tabs ---------- */
function makeTab(o = {}) {
  const t = { id: o.id || uid(), space: o.space || S.cur, url: o.url || '', title: o.title || '', icon: o.icon || '', pinned: !!o.pinned, born: !o.url, last: Date.now(), blocked: 0 };
  t.el = h('div.tab', { tabIndex: 0, role: 'tab' }, t.favEl = fav(t.icon, hostOf(t.url)), t.tEl = h('span.t'),
    t.auEl = h('button.ib.au', { tabIndex: -1, onclick: e => { e.stopPropagation(); mute(t); } }, icon('volume-2').firstChild), h('button.ib.cl', { tabIndex: -1, 'aria-label': 'Close tab', onclick: e => { e.stopPropagation(); closeTab(t); } }, icon('x').firstChild));
  t.el.addEventListener('keydown', e => { if (e.key === 'Enter') activate(t); });
  t.el.addEventListener('pointerdown', e => tabDown(e, t));
  t.el.addEventListener('auxclick', e => { if (e.button === 1) closeTab(t); });
  t.el.addEventListener('contextmenu', () => tabMenu(t));
  t.el.addEventListener('pointerenter', () => hover(t)); t.el.addEventListener('pointerleave', () => hover(null));
  paintTab(t); return t;
}
function paintTab(t) {
  const st = isStart(t);
  t.tEl.textContent = st ? 'New Tab' : t.found?.q || t.title || pretty(t.url);
  const key = st ? '#' : t.found ? 'glide' : t.icon + '|' + hostOf(t.url);
  if (t.favKey !== key) { t.favKey = key; const f = st ? h('span.fav', {}, icon('sparkles')) : t.found ? h('span.fav', {}, Glass.mark()) : fav(t.icon, hostOf(t.url)); t.favEl.replaceWith(f); t.favEl = f; if (booted) anim(f, [{ scale: .3 }, { scale: 1 }], 420, SPRING); }
  t.el.classList.toggle('loading', !!t.loading && !st); t.el.classList.toggle('asleep', (!t.wv || !!t.nap) && !st && !Music.is(t));
  const mu = Music.is(t); t.el.classList.toggle('audio', mu ? Music.playing() : !!t.playing || !!t.muted); setIcon2(t.auEl, (mu || t.mus ? Music.muted : t.muted) ? 'volume-x' : 'volume-2');
}
const setIcon2 = (el, n) => { if (el._n === n) return; el._n = n; el.replaceChildren(icon(n).firstChild); };

function openTab(url = '', { how = 'foreground', after = null, sp = S.cur, pinned = false } = {}) {
  const s = space(sp), cur = active(), mus = url === Music.URL && Music.tab(); if (mus) { if (how === 'foreground') activate(mus); return mus; }
  if (how === 'foreground' && url && sp === S.cur && cur && isStart(cur) && !cur.wv && !cur.pinned) { navigate(cur, url); return cur; }
  const t = makeTab({ url, space: sp, pinned }); T.set(t.id, t);
  const at = after ? s.tabs.indexOf(after.id) : -1;
  after && !after.pinned && at >= 0 ? s.tabs.splice(at + 1, 0, t.id) : s.tabs.push(t.id);
  syncSpace(s, t);
  if (url) ensureView(t);

  if (how === 'foreground') { activate(t); Pepper.opened(t); } else { save(); Pepper.dress(); if (how === 'background') toast('Opened in the background', { ic: 'plus', ms: 1500 }); }
  return t;
}
function newTab() {
  closeOverlays();
  const cur = active(); if (cur && isStart(cur) || !cur) { layout(); focusStart(); Pepper.opened(cur || null); return World.burst(); }
  const t = openTab(); focusStart(); return t;
}
const focusStart = () => setTimeout(() => { if (start.classList.contains('on')) $('#start-q').focus(); }, 30);

function closeTab(t, quiet) {
  if (!t) return;
  if (t === peek) return closePeek();
  if (t.tucked) { Music.lost(t); T.delete(t.id); t.el.remove(); return dropView(t); } // the song's page, which is in no list
  const s = space(t.space), i = s.tabs.indexOf(t.id);
  if (t.pinned) { // pinned tabs stay, they just go to sleep
    if (!t.wv && s.active !== t.id) return;
    dropView(t); if (s.active === t.id) { const n = s.tabs.map(x => T.get(x)).filter(x => !x.pinned).at(-1); s.active = null; if (n) activate(n); else { paintAll(); } } paintTab(t); return;
  }
  if (t.mus) Music.lost(t); else if (t.url) closed.push({ url: t.url, title: t.title, icon: t.icon, space: t.space, i });
  s.tabs.splice(i, 1); T.delete(t.id);
  if (s.split && (s.split.a === t.id || s.split.b === t.id)) { const o = s.split.a === t.id ? s.split.b : s.split.a; s.split = null; if (s.active === t.id) s.active = o; }
  else if (s.active === t.id) { const pool = s.tabs.filter(x => !T.get(x).pinned || T.get(x).wv); s.active = s.tabs[i] && pool.includes(s.tabs[i]) ? s.tabs[i] : pool.filter(x => s.tabs.indexOf(x) < i).at(-1) || pool.at(-1) || null; }
  // fold the row away
  const el = t.el, r = el.offsetTop, w = el.offsetWidth; if (!quiet && s.id === S.cur && !over) Pepper.closed(el);
  flip($$('.tab', s.el).filter(e => e !== el).concat($('.newtab', s.el)), () => { el.style.cssText = `position:absolute;top:${r}px;width:${w}px;pointer-events:none`; });
  anim(el, [{ opacity: 1 }, { opacity: 0, transform: 'translateX(-26px) scale(.94)' }], 220, 'ease-out').onfinish = () => el.remove();
  const snd = quiet ? null : live(t) && t.view.classList.contains('on') && !over && !CALM && !t.errEl && { Shatter: 'shatter', Burn: 'burn', 'Black hole': 'hole', Petals: 'petals' }[S.settings.closeFx] || 'close'; if (snd && snd !== 'petals') Sound.ui(snd); leavePage(t, snd === 'petals'); /* that one starts together with the first petal */ hover(null);
  if (s.id === S.cur) { const n = active(); if (n && n.url && !n.wv && !n.atStart) ensureView(n); paintAll(); focusPage(); }
  if (over) renderOverview(); save();
}
async function leavePage(t, rustle) {
  const v = t.view; if (!live(t) || !v.classList.contains('on') || over || CALM || S.settings.closeFx === 'Off' || t.errEl) return dropView(t, true);
  const sr = stage.getBoundingClientRect(), r = v.getBoundingClientRect(), box = { x: r.left - sr.left, y: r.top - sr.top, w: r.width, h: r.height }; let x = PX - sr.left, y = PY - sr.top; if (PX === null || x < box.x || y < 0) { x = box.x + box.w * (.35 + Math.random() * .3); y = box.h * (.35 + Math.random() * .25); }
  v.style.zIndex = 3; v.style.pointerEvents = 'none'; /* it is leaving: a click is for the page that comes after it */ const src = await Promise.race([glide.capture(t.wcId, Math.round(Math.min(1500, r.width * 1.4))), new Promise(ok => setTimeout(ok, 900))]); const played = S.settings.closeFx === 'Petals' ? await Petals.leave(src, r, () => rustle && Sound.ui('petals')) : await PageFX.play(S.settings.closeFx, src, box, [x, y]); if (rustle && !played) Sound.ui('close'); dropView(t, !played);
}
function reopen() { const c = closed.pop(); if (!c) return toast('Nothing to reopen', { ic: 'undo-2', ms: 1400 }); const sp = space(c.space) ? c.space : S.cur; if (sp !== S.cur) goSpace(sp); const t = openTab(c.url, { how: 'foreground' }); t.title ||= c.title; t.icon ||= c.icon; paintTab(t); }

function activate(t, { quiet } = {}) {
  if (!t) return;
  if (t.tucked) Music.untuck(t); const s = space(t.space), prev = active();
  if (prev && prev !== t) { shoot(prev); prev.last = Date.now(); }
  if (peek) closePeek(true);
  if (t.space !== S.cur) goSpace(t.space, true);
  s.active = t.id; t.last = Date.now(); Assist.went?.(t);
  if (t.url && !t.view && !t.atStart) ensureView(t);
  if (prev !== t && !quiet) { const p = isStart(t) ? start : t.view; if (p) { p.classList.remove('arrive'); void p.offsetWidth; p.classList.add('arrive'); } }
  if (over) toggleOverview(false, t);
  closeFind(); paintAll(); save(); if (!quiet) focusPage();
  if (t.el.isConnected) t.el.scrollIntoView({ block: 'nearest' });
}
const focusPage = () => { const t = target(); if (!$('#bar').hidden) return; if (typeof Assist !== 'undefined' && Assist.holds) return Assist.focus(); // in the middle of a chat: tabs come and go, the cursor stays there
  if (live(t)) t.wv.focus(); else if (isStart(t)) focusStart(); else if (Music.is(t) && !Music.pane.contains(document.activeElement)) Music.pane.focus({ preventScroll: true }); };
function step(d) { const s = space(), l = s.tabs.filter(x => !T.get(x).pinned || T.get(x).wv || x === s.active); if (!l.length) return; activate(T.get(l[(l.indexOf(s.active) + d + l.length) % l.length])); }
function mute(t) { if (Music.is(t) || t.mus && Music.uses(t)) return Music.mute(); t.muted = !t.muted; if (t.ready) t.wv.setAudioMuted(t.muted); paintTab(t); paintPlaying(); }

/* ---------- views ---------- */
function ensureView(t, cls = '') {
  if (t.wv) return t; if (Music.is(t)) return Music.open(t);
  const wv = document.createElement('webview');
  wv.setAttribute('partition', t.mus ? Music.part : glide.partition); wv.setAttribute('allowpopups', ''); wv.setAttribute('src', t.url);
  t.bar = h('div.load'); t.view = h('div.pane.fresh' + cls, {}, wv, t.bar); t.wv = wv; t.ready = false;
  const on = (n, f) => wv.addEventListener(n, f), mine = f => e => { if (t.wv === wv) f(e); };
  const getId = () => { try { t.wcId = wv.getWebContentsId(); } catch { /* not attached yet */ } };
  on('did-attach', getId); const shown = () => t.view?.classList.remove('fresh'); on('did-navigate', () => setTimeout(shown, 120)); on('did-fail-load', shown); on('dom-ready', shown);
  on('dom-ready', mine(() => { getId(); t.ready = true; if (t.muted) wv.setAudioMuted(true); if (t.queued) { const q = t.queued; t.queued = null; wv.loadURL(q).catch(() => {}); return; } applySite(t); paintBar(); }));
  on('did-start-loading', mine(() => { t.loading = true; loadBar(t, true); paintTab(t); paintBar(); }));
  on('did-stop-loading', mine(() => { t.loading = false; t.loadedAt = Date.now(); loadBar(t, false); paintTab(t); paintBar(); if (t.spot) { const [u, x, y] = t.spot; t.spot = null; if (u === t.url) run(t, `scrollTo(${+x},${+y})`); } if (visible().includes(t)) { Ambient.tick(); setTimeout(() => shoot(t), 900); } }));
  on('did-start-navigation', mine(e => { if (e.isMainFrame && !e.isSameDocument && !e.isInPlace) { t.errEl?.remove(); t.errEl = null; } }));
  on('page-title-updated', mine(e => { t.title = e.title; const x = HIST.find(v => v.u === t.url); if (x) { x.t = e.title; saveHist(); } paintTab(t); paintPlaying(); save(); }));
  on('page-favicon-updated', mine(e => { const u = e.favicons?.find(x => /^(https?|data):/.test(x)); if (!u) return; t.icon = u; const host = hostOf(t.url); for (const x of HIST) if (hostOf(x.u) === host) x.i = u; for (const c of S.shortcuts) if (hostOf(c.url) === host && c.icon !== u) { c.icon = u; paintShortcuts(); } paintTab(t); paintBar(); save(); }));
  const went = url => { if (url === 'about:blank' && !t.url) return; if (t.url !== url && hostOf(t.url) !== hostOf(url)) t.icon = ''; t.url = url; t.title ||= ''; remember(t); paintTab(t); paintBar(); save(); };
  on('did-navigate', mine(e => { Smooth.left(t); Cheats.left(t, e.url); t.thumb = null; if (t === active()) Vault.hideField(); went(e.url); Glass.left(t); }));
  on('did-navigate-in-page', mine(e => { if (e.isMainFrame) went(e.url); }));
  on('did-fail-load', mine(e => { if (e.isMainFrame && e.errorCode !== -3) showError(t, e); }));
  on('render-process-gone', mine(e => { if (e.reason !== 'clean-exit' && e.details?.reason !== 'clean-exit') showError(t, { errorCode: 'crash', validatedURL: t.url }); }));
  on('media-started-playing', mine(() => { t.playing = true; t.playedAt = Date.now(); paintTab(t); paintPlaying(); }));
  on('media-paused', mine(() => { setTimeout(() => { if (t.wv !== wv) return; let a = false; try { a = wv.isCurrentlyAudible(); } catch {} t.playing = a; paintTab(t); paintPlaying(); }, 350); }));
  on('update-target-url', mine(e => { const l = $('#linkhint'); if (e.url) l.textContent = pretty(e.url); l.classList.toggle('on', !!e.url); }));
  on('found-in-page', mine(e => { const r = e.result; $('#find span').textContent = r.matches ? `${r.activeMatchOrdinal} of ${r.matches}` : 'None'; }));
  on('enter-html-full-screen', mine(() => { document.body.classList.add('pagefs'); layout(); Cheats.lift(t); })); on('leave-html-full-screen', mine(() => { document.body.classList.remove('pagefs'); layout(); Cheats.lift(t); }));
  on('focus', mine(() => { const s = space(); if (s.split && t.id !== s.active && (t.id === s.split.a || t.id === s.split.b)) { s.active = t.id; paintAll(); } hidePop(); }));
  on('ipc-message', mine(e => { if (e.channel.startsWith('glass')) return Glass.message(t, e); if (e.channel.startsWith('light')) return Smooth.heard(t, e.channel, e.args[0]); if (e.channel === 'swipe') swiping(t, e.args[0]); if (e.channel === 'swipe-end') swipeEnd(t, e.args[0]); }));
  stage.insertBefore(t.view, $('#divider')); paintTab(t); return t;
}
function dropView(t, fade) {
  const v = t.view; if (!v) return; if (v === Music.pane) { t.view = null; v.classList.remove('on', 'focus2'); return paintPlaying(); } Glass.drop(t);
  Smooth.left(t); t.ch = null; t.wv = t.view = t.nap = null; t.wcId = null; t.ready = t.loading = t.playing = false; t.errEl = null; paintPlaying();
  if (fade && v.classList.contains('on')) { v.style.zIndex = 2; v.style.pointerEvents = 'none'; anim(v, [{ opacity: 1 }, { opacity: 0, transform: 'scale(.97)' }], 200, 'ease-out').onfinish = () => v.remove(); } else v.remove();
}
function navigate(t, url) {
  if (!t) { t = openTab(url); t.born = true; paintBar(); return t; }
  const mus = url === Music.URL && Music.tab(); if (mus && mus !== t) { activate(mus); return mus; } if (peek && t !== peek) closePeek(true);
  if (t.mus) { Music.lost(t); dropView(t); t.mus = false; } if (t.view && (url === Music.URL) !== Music.is(t)) dropView(t);
  t.url = url; t.atStart = false; t.title = ''; t.icon = ''; hover(null);
  if (!t.wv) { ensureView(t); if (start.classList.contains('on')) iris(t.view); } else if (t.ready) t.wv.loadURL(url).catch(() => {}); else t.queued = url;
  paintTab(t); paintAll(); save(); focusPage(); return t;
}
function iris(v) { // the page opens out of the spot you clicked
  if (CALM) return; const r = start.getBoundingClientRect(); let x = (PX ?? r.left + r.width / 2) - r.left, y = (PY ?? r.top + r.height / 2) - r.top; if (x < 0 || y < 0 || x > r.width) { x = r.width / 2; y = r.height / 2; } const R = Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y));
  start.classList.add('under'); v.style.zIndex = 2; anim(v, [{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${R}px at ${x}px ${y}px)` }], 620, 'cubic-bezier(.6,0,.15,1)').onfinish = () => { start.classList.remove('under'); v.style.zIndex = ''; };
}
function loadBar(t, on) {
  const b = t.bar; if (!b) return; b.getAnimations().forEach(a => a.cancel());
  if (on) b.animate([{ transform: 'scaleX(0)', opacity: 1 }, { transform: 'scaleX(.55)', opacity: 1, offset: .12 }, { transform: 'scaleX(.92)', opacity: 1 }], { duration: 9000, easing: 'cubic-bezier(.1,.7,.2,1)', fill: 'forwards' });
  else b.animate([{ transform: 'scaleX(.8)', opacity: 1 }, { transform: 'scaleX(1)', opacity: 1, offset: .5 }, { transform: 'scaleX(1)', opacity: 0 }], { duration: 420, easing: 'ease-out' });
}
function back(t = target()) { if (!t) return; if (t.atStart) return; if (Music.is(t) && Music.can(-1)) return Music.back(); if (t.ready && t.wv.canGoBack()) t.wv.goBack(); else if (t.born && t.view) { t.atStart = true; paintTab(t); paintAll(); focusStart(); } }
function forward(t = target()) { if (!t) return; if (t.atStart && t.view) { t.atStart = false; paintTab(t); paintAll(); focusPage(); } else if (Music.is(t)) Music.forward(); else if (t.ready && t.wv.canGoForward()) t.wv.goForward(); }
function reload(hard) { const t = target(); if (Music.is(t)) return Music.again(); if (!live(t)) return; if (t.loading && !hard) return t.wv.stop(); if (t.errEl) return navigate(t, t.errURL || t.url); hard ? t.wv.reloadIgnoringCache() : t.wv.reload(); }

function showError(t, e) {
  const url = e.validatedURL || t.url, host = hostOf(url), code = e.errorCode; t.errURL = url; if (/^https?:/.test(url)) t.url = url;
  const cert = code <= -200 && code > -300, map = { [-105]: ['globe', `Can’t find ${host}`, 'No site answers to that name. Check the spelling, or search for it instead.'], [-106]: ['wifi-off', 'You’re offline', 'Reconnect to the internet and this page will load again.'], [-102]: ['cloud', `${host} refused to connect`, 'The site is there but isn’t accepting visitors right now.'], [-118]: ['cloud', `${host} took too long`, 'It may be busy. Trying again often works.'], crash: ['triangle-alert', 'This page stopped working', 'It used too much memory or hit a problem. Your other tabs are fine.'] };
  const [ic, head, body] = cert ? ['lock-open', `${host} can’t prove who it is`, 'Its security certificate isn’t valid, so someone could be impersonating it. Glide stopped before sending anything.'] : map[code] || ['cloud', `Can’t open ${host}`, `The connection failed (${e.errorDescription || code}).`];
  t.errEl?.remove(); t.errEl = h('div.err', {}, icon(ic), h('h2', {}, head), h('p', {}, body), h('div', {}, h('button.btn.pri', { onclick: () => navigate(t, url) }, 'Try again'),
    code === -105 && h('button.btn', { onclick: () => navigate(t, searchURL(host)) }, 'Search instead'), /^https:/.test(url) && [-102, -118, -107, -100, -101, -324].includes(code) && h('button.btn', { onclick: () => navigate(t, url.replace(/^https:/, 'http:')) }, 'Try without encryption')));
  t.view?.append(t.errEl); paintTab(t); paintBar();
}
addEventListener('online', () => { for (const t of T.values()) if (t.errEl && visible().includes(t)) navigate(t, t.errURL); });

/* ---------- where pages sit ---------- */
function visible() { const s = space(), a = active(); if (!a) return []; if (s.split && (s.split.a === a.id || s.split.b === a.id)) return [T.get(s.split.a), T.get(s.split.b)]; return [a]; }
function layout() {
  const vis = visible(), s = space(), W = stage.clientWidth, split = vis.length === 2, g = 4; if (Music.tabbed) Music.tuck(vis);
  const put = (el, i) => { if (!split) { el.style.left = '0'; el.style.width = '100%'; } else { const x = Math.round(W * s.split.r); el.style.left = i ? x + g + 'px' : '0'; el.style.width = i ? W - x - g + 'px' : x - g + 'px'; } };
  for (const t of T.values()) if (t.view) { const i = isStart(t) ? -1 : vis.indexOf(t); t.view.classList.toggle('on', i >= 0); if (i >= 0 && t.nap) { if (t.nap === 'still') glide.smooth('wake', t.wcId); t.nap = null; paintTab(t); } t.view.classList.toggle('focus2', split && t === active()); if (i >= 0) put(t.view, i); }
  let si = vis.findIndex(isStart); if (!vis.length) si = 0;
  const was = start.classList.contains('on'); start.classList.toggle('on', si >= 0); start.classList.toggle('focus2', split && si >= 0 && isStart(active())); if (si >= 0) put(start, si); if (was !== si >= 0) World.run(si >= 0);
  const d = $('#divider'); d.hidden = !split; if (split) d.style.left = Math.round(W * s.split.r) - 4 + 'px';
  if (peek) placePeek(); Glass.show();
}
new ResizeObserver(() => S && layout()).observe(stage);
$('#divider').addEventListener('pointerdown', e => {
  document.body.classList.add('dragging', 'splitting'); const r = stage.getBoundingClientRect(), s = space();
  drag(e, ev => { let v = clamp((ev.clientX - r.left) / r.width, .2, .8); if (Math.abs(v - .5) < .018) v = .5; s.split.r = v; layout(); }, () => { document.body.classList.remove('splitting'); save(); });
});
$('#divider').addEventListener('dblclick', () => { const s = space(); s.split.r = .5; layout(); });
function drag(e, move, end) {
  document.body.classList.add('dragging');
  const m = ev => move(ev), u = ev => { removeEventListener('pointermove', m); removeEventListener('pointerup', u); removeEventListener('pointercancel', u); document.body.classList.remove('dragging'); end?.(ev); };
  addEventListener('pointermove', m); addEventListener('pointerup', u); addEventListener('pointercancel', u);
}
function splitWith(t, on = 'r') {
  const s = space(), a = active(); if (!t || !a) return;
  if (t === a) return; if (isStart(t) && isStart(a)) return toast('Open a page first, then split', { ic: 'columns-2' });
  if (t.space !== s.id) moveToSpace(t, s.id);
  s.split = on === 'r' ? { a: a.id, b: t.id, r: .5 } : { a: t.id, b: a.id, r: .5 };
  if (t.url && !t.wv) ensureView(t); s.active = t.id; paintAll();
  const el = isStart(t) ? start : t.view; anim(el, [{ transform: `translateX(${on === 'r' ? 90 : -90}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], 480); save(); focusPage();
}
function splitCmd() { const s = space(); if (s.split && visible().length === 2) { s.split = null; paintAll(); save(); return; } if (isStart(active())) return toast('Open a page first, then split', { ic: 'columns-2' }); openBar({ mode: 'split' }); }

/* ---------- peek ---------- */
function openPeek(url) {
  if (peek) return navigate(peek, url);
  if (over) toggleOverview(false);
  const t = makeTab({ url }); peek = t; ensureView(t, '.peek'); t.view.classList.add('on');
  t.dim = h('div.peekdim', { onclick: () => closePeek() });
  t.ctl = h('div.peekbar', {}, h('button', { 'data-tip': 'Close  esc', onclick: () => closePeek() }, icon('x')), h('button', { 'data-tip': 'Open as tab', onclick: () => keepPeek() }, icon('maximize-2')), h('button', { 'data-tip': 'Open in split view', onclick: () => keepPeek(true) }, icon('columns-2')));
  stage.append(t.dim, t.ctl); placePeek();
  anim(t.view, [{ transform: 'translateY(60px) scale(.9)', opacity: 0 }, { transform: 'none', opacity: 1 }], 560, SPRING); paintBar(); setTimeout(focusPage, 50);
}
function placePeek() { const W = stage.clientWidth, w = Math.min(980, W - 130), x = (W - w) / 2 - 12; Object.assign(peek.view.style, { left: x + 'px', width: w + 'px', top: '26px', height: 'calc(100% - 52px)' }); Object.assign(peek.ctl.style, { left: x + w + 12 + 'px', top: '26px' }); }
function closePeek(quick) { const t = peek; if (!t) return; peek = null; t.ctl.remove(); const d = t.dim; anim(d, [{ opacity: 1 }, { opacity: 0 }], 200).onfinish = () => d.remove(); const v = t.view; t.wv = t.view = null; if (quick) v.remove(); else anim(v, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(50px) scale(.92)', opacity: 0 }], 200, 'ease-in').onfinish = () => v.remove(); paintBar(); if (!quick) focusPage(); }
function keepPeek(split) {
  const t = peek, from = active(), s = space(), r = t.view.getBoundingClientRect(); peek = null; t.ctl.remove(); const d = t.dim; anim(d, [{ opacity: 1 }, { opacity: 0 }], 260).onfinish = () => d.remove();
  T.set(t.id, t); const i = from ? s.tabs.indexOf(from.id) : -1; s.tabs.splice(from?.pinned ? s.tabs.length : i + 1, 0, t.id); syncSpace(s, t);
  t.view.classList.remove('peek'); Object.assign(t.view.style, { top: '', height: '' }); t.view.style.zIndex = 23;
  if (split && from) splitWith(t); else { s.active = t.id; paintAll(); }
  const n = t.view.getBoundingClientRect(); anim(t.view, [{ transformOrigin: '0 0', transform: `translate(${r.left - n.left}px,${r.top - n.top}px) scale(${r.width / n.width},${r.height / n.height})` }, { transformOrigin: '0 0', transform: 'none' }], 460).onfinish = () => { if (t.view) t.view.style.zIndex = ''; if (!split && from) from.view?.classList.remove('on'); };
  if (!split) from?.view?.classList.add('on'); save(); focusPage();
}

/* ---------- sidebar ---------- */
function buildSpace(s) {
  s.el = h('section.space', {}, h('div.hl'), h('div.pins'), h('button.space-h', { 'data-tip': 'Home page', onclick: () => goHome(s), ondblclick: e => editSpace(s, e.currentTarget), oncontextmenu: e => editSpace(s, e.currentTarget) }, icon(s.icon), h('span.nm', {}, s.name), h('span.grow'), h('span.ib', { onclick: e => { e.stopPropagation(); editSpace(s, e.currentTarget); }, 'aria-label': 'Edit space' }, icon('palette').firstChild)),
    h('div.list'), h('button.newtab', { onclick: newTab }, icon('plus'), 'New tab'));
  s.el.addEventListener('scroll', () => hover(null)); return s.el;
}
function syncSpace(s, fresh) {
  const pins = $('.pins', s.el), list = $('.list', s.el), els = $$('.tab', s.el).concat($('.newtab', s.el), $('.space-h', s.el));
  flip(els, () => { for (const [box, want] of [[pins, true], [list, false]]) s.tabs.map(x => T.get(x)).filter(t => t.pinned === want).forEach((t, i) => { if (box.children[i] !== t.el) box.insertBefore(t.el, box.children[i] || null); }); });
  if (fresh && booted) anim(fresh.el, [{ opacity: 0, transform: 'translateX(-22px) scale(.95)' }, { opacity: 1, transform: 'none' }], 460, SPRING);
  paintHl(s);
}
function paintHl(s) {
  const t = T.get(s.active), hl = $('.hl', s.el); if (!t || !t.el.isConnected) { hl.style.opacity = 0; return; }
  let x = 0, y = 0; for (let e = t.el; e && e !== s.el; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
  if (hl.style.opacity !== '1') { hl.style.transition = 'none'; requestAnimationFrame(() => hl.style.transition = ''); }
  Object.assign(hl.style, { opacity: 1, transform: `translate(${x}px,${y}px)`, width: t.el.offsetWidth + 'px', height: t.el.offsetHeight + 'px' });
}
function paintAll() { Pepper.dress();
  for (const s of S.spaces) { const sp = s.split && (s.split.a === s.active || s.split.b === s.active) ? s.split : null; for (const id of s.tabs) { const e = T.get(id).el; e.classList.toggle('on', id === s.active); e.classList.toggle('insplit', !!sp && (id === sp.a || id === sp.b)); } paintHl(s); }
  layout(); paintBar(); paintPlaying(); Ambient.tick();
}
function paintBar() {
  const t = target(), st = isStart(t), a = $('#addr'); a.classList.toggle('has', !st);
  $('#addr-t').textContent = st ? 'Search or type an address' : Music.is(t) ? 'Music' : hostOf(t.url) || t.url;
  setIcon($('#addr-ic'), st ? 'search' : Music.is(t) ? 'music' : /^https:/.test(t.url) ? 'lock' : 'lock-open');
  $('#addr-light').hidden = st || !Smooth.did(t); Cheats.bar(t, st); const n = $('#addr-site'); if (!st && t.blocked) n.dataset.n = t.blocked > 99 ? '99+' : t.blocked; else delete n.dataset.n;
  let b = false, f = false; try { b = !st && (t.ready && t.wv.canGoBack() || Music.is(t) && Music.can(-1) || t.born && !!t.view && t !== peek); f = t && (t.atStart && !!t.view || !st && Music.is(t) && Music.can(1) || !st && t.ready && t.wv.canGoForward()); } catch {}
  $('#b-back').disabled = !b; $('#b-fwd').disabled = !f; $('#b-reload').disabled = st; setIcon($('#b-reload'), !st && t.loading ? 'x' : 'rotate-cw');
}
// With a narrow sidebar or many spaces the bottom row runs out of room. Then the spaces get a row of their own.
const foot = $('#side footer'), fitDots = () => { const n = S?.spaces.length + (PRIVATE ? 0 : 1); if (n) foot.classList.toggle('two', PRIVATE || foot.clientWidth - 142 < n * 24 - 2); };
new ResizeObserver(fitDots).observe(foot);
function paintDots() {
  const n = $('#space-dots'); if (PRIVATE) { if (!n.firstChild) n.append(h('button.leave', { 'data-tip': 'Closes this window and forgets it. Your other tabs come back  ⇧⌘N', onclick: () => glide.leaveIncognito() }, icon('log-out'), h('span', {}, 'Leave Incognito'))); return fitDots(); } n.replaceChildren(...S.spaces.map(s => h('button', { className: s.id === S.cur ? 'on' : '', 'data-tip': s.name, 'data-sp': s.id, onclick: () => s.id === S.cur ? goHome(s) : goSpace(s.id), oncontextmenu: e => editSpace(s, e.currentTarget) }, icon(s.icon))), PRIVATE ? '' : h('button', { 'data-tip': 'New space', onclick: newSpace }, icon('plus'))); fitDots(); const on = $('.on', n); if (on && n.scrollWidth > n.clientWidth) n.scrollLeft = on.offsetLeft - n.offsetLeft - n.clientWidth / 2 + on.offsetWidth / 2; // more spaces than fit: keep this one in sight
}
// The start page of a space: the tab that already shows it, or a new one. What you had open stays open.
function goHome(s = space()) { if (s.id !== S.cur) goSpace(s.id); if (peek) closePeek(true); const t = s.tabs.map(x => T.get(x)).find(x => x && isStart(x)); if (t && t !== active()) { closeOverlays(); activate(t); focusStart(); } else newTab(); }
function goSpace(id, quiet) {
  const i = S.spaces.findIndex(s => s.id === id); if (i < 0) return; const prev = active(); if (prev && id !== S.cur) shoot(prev);
  if (peek) closePeek(true); const dir = Math.sign(i - S.spaces.findIndex(s => s.id === S.cur)); S.cur = id; track.classList.remove('live'); track.style.transform = `translateX(${-i * 100}%)`; hue(); paintDots();
  const t = active(); if (t && t.url && !t.wv && !t.atStart) ensureView(t);
  if (!quiet) { closeFind(); paintAll(); if (dir) for (const v of visible().length ? visible() : [null]) { const el = isStart(v) ? start : v.view; anim(el, [{ transform: `translateX(${dir * 70}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], 520); } if (over) renderOverview(); focusPage(); save(); }
}
addEventListener('focus', () => { if (S) pushSettings(); }); // another window may be in another space
function hue() { const s = space(), r = document.documentElement.style; if (shaded !== shade()) pushSettings(); r.setProperty('--h', Pepper.on() ? 318 : s.h); Pepper.dress(); r.setProperty('--c', PRIVATE ? .35 : 1); World.set(worldOf(s)); paintWorld(); setTimeout(World.tint, 60); setTimeout(World.tint, 760); }
function newSpace() { const used = S.spaces.map(s => s.icon), s = { id: uid(), name: 'New space', icon: SPACE_ICONS.find(x => !used.includes(x)) || 'star', h: Math.round((space().h + 97) % 360), tabs: [], active: null }; S.spaces.push(s); track.append(buildSpace(s)); goSpace(s.id); setTimeout(() => editSpace(s, $('.space-h', s.el), true), 380); }
function editSpace(s, anchor, fresh) {
  const paint = () => { $('.space-h i', s.el).replaceWith(icon(s.icon)); $('.nm', s.el).textContent = s.name; paintDots(); if (s.id === S.cur) hue(); save(); };
  const knob = h('b', { style: { '--v': s.h, left: s.h / 3.6 + '%' } }), strip = h('div.hue', { 'aria-label': 'Colour' }, knob);
  strip.addEventListener('pointerdown', e => { const set = ev => { const r = strip.getBoundingClientRect(); s.h = Math.round(clamp((ev.clientX - r.left) / r.width, 0, 1) * 359); knob.style.left = s.h / 3.6 + '%'; knob.style.setProperty('--v', s.h); if (s.id === S.cur) { document.documentElement.style.setProperty('--h', s.h); World.tint(); } }; set(e); drag(e, set, paint); });
  const icons = h('div.icons', {}, SPACE_ICONS.map(n => h('button', { className: n === s.icon ? 'on' : '', onclick: e => { s.icon = n; $$('.icons .on').forEach(x => x.classList.remove('on')); e.currentTarget.classList.add('on'); paint(); } }, icon(n))));
  const name = h('input.name', { value: s.name, spellcheck: false, maxLength: 24, oninput: e => { s.name = e.target.value || 'Space'; $('.nm', s.el).textContent = s.name; save(); }, onkeydown: e => { if (e.key === 'Enter') { hidePop(); paintDots(); } } });
  let sure = false;
  pop(anchor, name, strip, icons, worldPicks(s), S.spaces.length > 1 && !PRIVATE && h('div.line', { style: { 'margin-top': '6px' } }, h('span'), h('button.link', { onclick: e => { if (s.tabs.length && !sure) { sure = true; e.target.textContent = `Close its ${s.tabs.length} tab${s.tabs.length > 1 ? 's' : ''} and delete?`; return; } hidePop(); deleteSpace(s); } }, 'Delete space')));
  if (fresh) name.select();
}
function deleteSpace(s) { const i = S.spaces.indexOf(s); for (const id of s.tabs) { if (T.get(id).mus) Music.lost(T.get(id)); dropView(T.get(id)); T.delete(id); } S.spaces.splice(i, 1); s.el.remove(); if (S.cur === s.id) { S.cur = S.spaces[Math.max(0, i - 1)].id; } goSpace(S.cur); paintAll(); }
function moveToSpace(t, id) { const a = space(t.space), b = space(id); if (a === b) return; if (a.split && [a.split.a, a.split.b].includes(t.id)) a.split = null; a.tabs = a.tabs.filter(x => x !== t.id); if (a.active === t.id) a.active = a.tabs.filter(x => !T.get(x).pinned).at(-1) || null; t.space = id; b.tabs.push(t.id); const n = T.get(a.active); if (a.id === S.cur && n && n.url && !n.wv) ensureView(n); syncSpace(a); syncSpace(b); if (!b.active) b.active = t.id; paintAll(); save(); }

// Swipe the sidebar sideways to change space.
let wx = 0, wt = 0, wlock = 0;
$('#spaces').addEventListener('wheel', e => {
  if (Math.abs(e.deltaX) < Math.abs(e.deltaY) && !wx) return; const now = Date.now(); if (now < wlock) { wlock = Math.max(wlock, now + 90); return; }
  const i = S.spaces.findIndex(s => s.id === S.cur), W = track.clientWidth; wx += e.deltaX; const edge = i === 0 && wx < 0 || i === S.spaces.length - 1 && wx > 0, off = edge ? wx * .22 : wx; track.classList.add('live'); track.style.transform = `translateX(${-i * W - clamp(off, -W, W)}px)`;
  clearTimeout(wt); const done = () => { const d = Math.sign(wx), go = !edge && Math.abs(wx) > 70; wx = 0; go ? goSpace(S.spaces[i + d].id) : (track.classList.remove('live'), track.style.transform = `translateX(${-i * 100}%)`); };
  if (!edge && Math.abs(wx) > W * .55) { wlock = now + 420; done(); } else wt = setTimeout(done, 90);
}, { passive: true });

/* drag tabs: reorder, pin, move to a space, or drop on the page to split */
const tabDragging = (s, on) => { flip($$('.tab,.space-h,.newtab', s.el), () => document.body.classList.toggle('tabdrag', on)); paintHl(s); };
function tabDown(e, t) {
  if (e.button || e.target.closest('.ib')) return; const x0 = e.clientX, y0 = e.clientY, r = t.el.getBoundingClientRect(); let g = null, zone = null, dropSp = null; const s = space(t.space);
  hover(null);
  if (t.id !== s.active) activate(t);
  drag(e, ev => {
    if (!g) { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return; g = t.el.cloneNode(true); g.id = 'ghost'; g.classList.remove('insplit'); g.style.width = '210px'; g.style.height = '35px'; g.style.justifyContent = 'flex-start'; document.body.append(g); if (t.pinned) $('.t', g).style.display = ''; t.el.classList.add('held'); tabDragging(s, true); }
    g.style.transform = `translate(${ev.clientX - Math.min(x0 - r.left, 180)}px,${ev.clientY - 17}px) rotate(${clamp(ev.movementX * .5, -5, 5)}deg)`;
    const sr = stage.getBoundingClientRect(), dz = $('#dropzone'); zone = null; dropSp?.classList.remove('drop'); dropSp = null;
    if (ev.clientX > sr.left + 10) { const others = active() === t ? visible().find(v => v !== t) || s.tabs.map(x => T.get(x)).filter(v => v !== t && v.url && !v.pinned).at(-1) : active(); if (others && s.tabs.length > 1) { zone = ev.clientX > sr.left + sr.width / 2 ? 'r' : 'l'; dz.classList.toggle('r', zone === 'r'); } }
    else { dropSp = document.elementsFromPoint(ev.clientX, ev.clientY).find(n => n.dataset?.sp && n.dataset.sp !== s.id) || null; dropSp?.classList.add('drop'); if (!dropSp) reorder(ev); }
    dz.classList.toggle('on', !!zone);
  }, () => {
    $('#dropzone').classList.remove('on'); if (!g) return; tabDragging(s, false); const n = t.el.getBoundingClientRect(), gone = zone || dropSp;
    anim(g, gone ? [{}, { opacity: 0, scale: .7 }] : [{}, { transform: `translate(${n.left}px,${n.top}px)` }], 260).onfinish = () => { g.remove(); t.el.classList.remove('held'); };
    if (dropSp) { moveToSpace(t, dropSp.dataset.sp); paintDots(); toast(`Moved to ${space(t.space).name}`, { ic: space(t.space).icon, ms: 1600 }); }
    else if (zone) { const other = visible().find(v => v !== t) || s.tabs.map(x => T.get(x)).filter(v => v !== t && v.url && !v.pinned).at(-1); if (other) { s.split = null; s.active = other.id; if (!other.wv) ensureView(other); splitWith(t, zone); } }
    save();
  });
  function reorder(ev) {
    const pins = $('.pins', s.el), list = $('.list', s.el), pr = pins.getBoundingClientRect(), inPins = ev.clientY < pr.bottom + 6; let changed = t.pinned !== inPins; if (changed && inPins && !t.url) return; t.pinned = inPins;
    const box = inPins ? pins : list, sib = $$('.tab', box).filter(x => x !== t.el); let i = 0; for (const x of sib) { const q = x.getBoundingClientRect(); if (inPins ? ev.clientY > q.bottom || ev.clientY > q.top && ev.clientX > q.left + q.width / 2 : ev.clientY > list.getBoundingClientRect().top + x.offsetTop + x.offsetHeight / 2) i++; }
    const ids = sib.map(x => s.tabs.find(k => T.get(k).el === x)); ids.splice(i, 0, t.id); const rest = s.tabs.filter(k => k !== t.id && T.get(k).pinned !== inPins), next = inPins ? [...ids, ...rest] : [...rest, ...ids];
    if (changed || next.join() !== s.tabs.join()) { s.tabs = next; syncSpace(s); }
  }
}
async function tabMenu(t) {
  hover(null); const others = S.spaces.filter(s => s.id !== t.space), a = active();
  const id = await glide.tabMenu([{ id: 'reload', label: 'Reload', enabled: !!t.wv }, { id: 'dup', label: 'Duplicate', enabled: !!t.url }, { id: 'pin', label: t.pinned ? 'Unpin' : 'Pin', enabled: !!t.url }, { id: 'split', label: 'Split with Current Tab', enabled: !!a && a !== t && t.space === S.cur }, ...(others.length ? [{ label: 'Move to Space', items: others.map(s => ({ id: 'sp:' + s.id, label: s.name })) }] : []), '-', { id: 'mute', label: t.muted ? 'Unmute' : 'Mute', enabled: !!t.wv }, { id: 'sleep', label: 'Put to Sleep', enabled: !!t.wv && !visible().includes(t) }, { id: 'copy', label: 'Copy Link', enabled: !!t.url }, '-', { id: 'close', label: t.pinned ? 'Close Page' : 'Close' }, { id: 'others', label: 'Close Other Tabs', enabled: space(t.space).tabs.some(x => x !== t.id && !T.get(x).pinned) }]);
  if (!id) return; const s = space(t.space);
  ({ reload: () => t.wv?.reload(), dup: () => openTab(t.url, { after: t, sp: t.space }), pin: () => pin(t), split: () => splitWith(t), mute: () => mute(t), sleep: () => sleep(t, true), copy: () => copyLink(t), close: () => closeTab(t), others: () => { activate(t); for (const x of [...s.tabs]) if (x !== t.id && !T.get(x).pinned) closeTab(T.get(x)); } }[id] || (() => { moveToSpace(t, id.slice(3)); }))();
}
function pin(t = active()) { if (!t || !t.url) return; t.pinned = !t.pinned; const s = space(t.space); s.tabs = [...s.tabs.filter(x => T.get(x).pinned), ...s.tabs.filter(x => !T.get(x).pinned)]; syncSpace(s); paintAll(); save(); }
/* Sleep: the page stays loaded and goes quiet, so it is just how it was left. Only pages nobody is in the middle of are ever closed to free memory:
   when asked to, or when a lot of them are asleep. Those come back at the same spot. */
const NAPS = 6, idle = t => t.wv && !t.mus && !Assist.uses?.(t) && !t.playing && !t.loading && !Notes.uses(t) && !visible().includes(t) && t !== peek;
async function sleep(t, free) {
  if (!idle(t)) return; const wv = t.wv, busy = !t.errEl && t.ready && await glide.busy(t.wcId); if (t.wv !== wv || !idle(t)) return;
  if (free && !busy) { const p = await Promise.race([run(t, '[scrollX,scrollY]'), new Promise(r => setTimeout(r, 400))]); if (t.wv !== wv || !idle(t)) return; t.spot = p && [t.url, ...p]; dropView(t); return paintTab(t); }
  t.nap = busy ? 'kept' : 'quiet'; paintTab(t);
  if (!busy) { const v = t.view.style; v.visibility = 'visible'; setTimeout(() => { v.visibility = ''; }, 120); } // taking its picture leaves a hidden page running as if it were on screen; this tells it that it isn't
}
function restTabs(now = Date.now()) {
  const m = S?.settings.sleepMin; for (const t of visible()) t.last = now; if (!m) return;
  for (const t of T.values()) if (!t.nap && idle(t) && now - t.last > m * 6e4) sleep(t);
  [...T.values()].filter(t => t.nap === 'quiet' && idle(t)).sort((a, b) => b.last - a.last).slice(NAPS).forEach(t => sleep(t, true));
}
setInterval(restTabs, 30000);

/* hover cards */
const hc = $('#hovercard'); let hT = 0, hOn = null;
function hover(t) {
  clearTimeout(hT); if (!t) { hT = setTimeout(() => { hc.classList.remove('on'); hOn = null; }, 60); return; } if (document.body.classList.contains('dragging')) return;
  hT = setTimeout(() => { if (!t.el.isConnected) return; const r = t.el.getBoundingClientRect(); hc.replaceChildren(...[t.thumb && !visible().includes(t) && h('img.sh', { src: t.thumb, alt: '' }), h('b', {}, isStart(t) ? 'New Tab' : t.title || t.url), h('span', {}, isStart(t) ? 'Ready when you are' : hostOf(t.url) + (t.wv && !t.nap ? '' : ', asleep'))].filter(Boolean)); const y = clamp(r.top - 6, 8, innerHeight - hc.offsetHeight - 8); if (!hOn) { hc.style.transition = 'opacity .16s'; hc.style.transform = `translateY(${y}px)`; void hc.offsetWidth; hc.style.transition = ''; } else hc.style.transform = `translateY(${y}px)`; hc.classList.add('on'); hOn = t; }, hOn ? 40 : 480);
}
async function shoot(t) { if (!live(t) || t.errEl || document.hidden) return; const s = await glide.capture(t.wcId, 640); if (s && t.wv) t.thumb = s; }

/* collapse, reveal, resize */
function toggleSide(v = !S.collapsed) {
  S.collapsed = v; document.body.classList.remove('reveal', 'settled'); const w = S.sideW - 8;
  if (v) { document.body.classList.add('collapsed'); anim(stage, [{ transform: `translateX(${w}px)` }, { transform: 'none' }], 500); anim(side, [{ transform: 'translateX(0)', background: 'transparent', boxShadow: 'none' }, { transform: 'translateX(-105%)', background: 'transparent', boxShadow: 'none' }], 420); }
  else { document.body.classList.remove('collapsed'); stage.style.left = '8px'; anim(side, [{ transform: 'translateX(-100%)' }, { transform: 'none' }], 500); anim(stage, [{ transform: 'none' }, { transform: `translateX(${w}px)` }], 500, SOFT, { fill: 'forwards' }).onfinish = e => { stage.style.left = ''; e.target.cancel(); }; }
  $('#b-side').dataset.tip = v ? 'Keep sidebar open  ⌘\\' : 'Hide sidebar  ⌘\\'; glide.trafficLights(!v); layout(); S.spaces.forEach(paintHl); save();
}
const reveal = v => { if (!S.collapsed || document.body.classList.contains('reveal') === v) return; document.body.classList.toggle('reveal', v); document.body.classList.remove('settled'); glide.trafficLights(v); };
side.addEventListener('transitionend', e => { if (e.target === side && document.body.classList.contains('reveal')) document.body.classList.add('settled'); });
$('#edge').addEventListener('pointerenter', () => reveal(true));
side.addEventListener('pointerleave', e => { if (e.clientX > 4) setTimeout(() => { if (!side.matches(':hover') && $('#pop').hidden && !document.body.classList.contains('dragging')) reveal(false); }, 220); });
$('#grip').addEventListener('pointerdown', e => drag(e, ev => { S.sideW = clamp(ev.clientX, 208, 380); document.documentElement.style.setProperty('--sw', S.sideW + 'px'); S.spaces.forEach(paintHl); }, save));

/* now playing: a small player for whatever plays in a tab you aren't looking at */
let np = null; const hms = s => { s = Math.max(0, Math.floor(s)); const hh = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (hh ? hh + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };
function paintPlaying() {
  Music.small();
  const box = $('#playing'), vis = visible(), t = [...T.values()].filter(x => (x.playing || x.held) && !(x.mus && Music.uses(x)) && !vis.includes(x)).sort((a, b) => b.playedAt - a.playedAt)[0];
  for (const x of T.values()) if (vis.includes(x)) x.held = false; if (Music.wants()) { np = null; return Music.side(box); } Music.place(true);
  if (!t) { box.classList.remove('on'); np = null; return; }
  if (np?.t !== t || !np.el.isConnected) {
    const ib = (tip, ic, f) => h('button.ib', { 'data-tip': tip, 'aria-label': tip, onclick: f }, icon(ic).firstChild), to = (v, by) => { run(t, PageTools.mediaTo(v, by)); if (np?.i) { np.i.t = clamp(by ? np.i.t + v : v, 0, np.i.d || 1e9); np.at = Date.now(); flowNp(); } }, art = h('span.art', {}, h('span.eq', {}, h('b'), h('b'), h('b'))), name = h('b'), by = h('small'), play = ib('Pause', 'pause', async () => { t.held = true; const on = await run(t, PageTools.toggleMedia, true); t.playing = !!on; paintPlaying(); lookNp(); }), fill = h('i'), rail = h('div.rail', { role: 'slider', 'aria-label': 'Where in the video' }, fill), now = h('small.tm'), all = h('small.tm');
    rail.addEventListener('pointerdown', e => { const r = rail.getBoundingClientRect(), at = ev => clamp((ev.clientX - r.left) / r.width, 0, 1) * (np?.i?.d || 0); if (!np?.i?.d) return; np.hold = at(e); flowNp(); drag(e, ev => { if (np) { np.hold = at(ev); flowNp(); } }, () => { if (!np) return; const v = np.hold; np.hold = null; to(v); }); });
    const el = h('div', {}, h('div.np', { onclick: e => { if (!e.target.closest('.ib,.rail')) activate(t); } }, h('div.top', {}, art, h('span.t', {}, name, by), ib('Pop out video', 'picture-in-picture-2', () => pip(t))), h('div.ctl', {}, now, rail, all), h('div.btns', {}, ib('Back 10 seconds', 'rewind', () => to(-10, true)), play, ib('Forward 10 seconds', 'fast-forward', () => to(10, true)), ib('Go to the tab', 'arrow-up-right', () => activate(t))))); np = { t, el, art, name, by, play, fill, now, all, i: null, at: 0, pic: '', hold: null }; box.replaceChildren(el); lookNp();
  }
  np.el.firstChild.classList.toggle('go', !!t.playing); setIcon2(np.play, t.playing ? 'pause' : 'play'); np.play.dataset.tip = t.playing ? 'Pause' : 'Play'; flowNp(); requestAnimationFrame(() => box.classList.toggle('on', !!np));
}
function flowNp() { // moves along by itself between looks
  if (!np) return; const { t, i } = np, name = i?.title || t.title || hostOf(t.url), by = i?.by || hostOf(t.url); if (np.name.textContent !== name) np.name.textContent = name; if (np.by.textContent !== by) np.by.textContent = by;
  const d = i?.d || 0, at = np.hold ?? (i ? Math.min(d || 1e9, i.t + (t.playing && i.on ? (Date.now() - np.at) / 1000 : 0)) : 0); np.el.classList.toggle('live', !d); np.fill.style.width = d ? at / d * 100 + '%' : '0'; np.now.textContent = hms(at); np.all.textContent = d ? hms(d) : 'Live';
  if (np.pic !== (i?.art || '')) { const me = np; np.pic = i?.art || ''; $('img', np.art)?.remove(); if (np.pic) { const im = h('img', { alt: '', referrerPolicy: 'no-referrer', draggable: false }); im.onload = () => { if (np === me) { me.art.append(im); anim(im, [{ opacity: 0 }, { opacity: 1 }], 300); } }; im.src = np.pic; } }
}
async function lookNp() { const me = np; if (!me || !live(me.t) || document.hidden) return; const i = await run(me.t, PageTools.mediaInfo); if (np !== me || !i) return; me.i = i; me.at = Date.now(); flowNp(); }
setInterval(() => { if (np && !document.hidden) flowNp(); }, 500); setInterval(lookNp, 3000);

/* ---------- history, suggestions, commands ---------- */
function remember(t) { if (PRIVATE || t.mus || !/^https?:/.test(t.url)) return; let x = HIST.find(v => v.u === t.url); if (x) { x.n++; x.l = Date.now(); HIST.splice(HIST.indexOf(x), 1); } else x = { u: t.url, t: '', i: t.icon, n: 1, l: Date.now() }; HIST.unshift(x); if (HIST.length > 5000) HIST.length = 5000; saveHist(); }
const searchURL = q => (ENGINES[S.settings.engine] || ENGINES.Google) + encodeURIComponent(q.trim());
const bookmarked = u => S.bookmarks.find(b => b.url === u);
// these two come and go with the account, so they are looked up when the list opens
const commands = () => !Sync.ready || PRIVATE ? COMMANDS : [...COMMANDS, ['Your Glide account', 'cloud', () => prefs('Account')], ...(Sync.me ? [['Sync now', 'refresh-cw', () => Sync.now()]] : [])];
const COMMANDS = [
  ['New tab', 'plus', newTab, '⌘T'], ['Ask the assistant', 'sparkle', () => Assist.toggle(true), '⌘J'], ['Take notes on this page', 'notebook-pen', () => PRIVATE || Notes.open(), '⇧⌘Y'], ['See all tabs', 'layout-grid', () => toggleOverview(), '⌘E'], ['Focus timer', 'timer', () => PRIVATE || Focus.setup(), '⇧⌘F'], ['What’s slowing things down?', 'gauge', () => Smooth.panel()], ['Cheats for this game', 'gamepad-2', () => Cheats.toggle()], ...(PRIVATE ? [] : [['Pepper mode', 'flower-2', () => Pepper.toggle()]]), ['Set a timer or alarm', 'alarm-clock', () => Timers.setup(), '⌥⌘T'], ['Split view', 'columns-2', splitCmd, '⇧⌘\\'], ['Zap something on this page', 'zap', () => zap(), '⇧⌘X'], ['Reader view', 'book-open', () => reader(), '⇧⌘E'], ['Dim page', 'moon', () => dim(), '⇧⌘D'],
  ['Pop out video', 'picture-in-picture-2', () => pip()], ['Snap page', 'camera', () => snap(), '⇧⌘S'], ['Snip part of this page', 'crop', () => Snip.open(), '⌥⌘S'], ['Copy page link', 'link', () => copyLink(), '⇧⌘C'], ['Bookmark this page', 'bookmark', () => bookmark(), '⌘D'], ['Pin tab', 'pin', () => pin(), '⌥⌘P'], ['Hide or show sidebar', 'panel-left', () => toggleSide(), '⌘\\'], ['Google accounts', 'user', () => { if (!Accounts.list().length) return Accounts.add(); if (!isStart(active())) openTab(''); setTimeout(() => Accounts.menu($('#accts')), 350); }], ['Add a Google account', 'plus', () => Accounts.add()], ['New space', 'sparkles', newSpace, '⌥⌘N'], PRIVATE ? ['Leave incognito', 'log-out', () => glide.leaveIncognito(), '⇧⌘N'] : ['Go incognito', 'hat-glasses', () => glide.privateWindow(), '⇧⌘N'], ['Open this page in incognito', 'hat-glasses', () => glide.privateWindow(active()?.url)],
  ['Library', 'history', () => library('History'), '⌘Y'], ['Downloads', 'download', () => library('Downloads'), '⇧⌘J'], ['Settings', 'settings', () => prefs(), '⌘,'], ['Music', 'music', () => Music.show()], ['Pause or play music', 'pause', () => Music.toggle()], ['Next song', 'skip-forward', () => Music.step(1)], ['Skip the ad', 'fast-forward', () => Music.skipKey(), '⌥S'], ['Watch the music video', 'clapperboard', () => Music.st.st === 'off' ? Music.show() : Music.video()], ['Passwords', 'key-round', () => Vault.open(), '⇧⌘L'], ['Sound settings', 'volume-2', () => prefs('Sound')], ...(PRIVATE ? [] : [[`Dot, the helper for your whole ${glide.win ? 'PC' : 'Mac'}`, 'mouse-pointer-click', () => prefs('Dot')]]), ['Search pages look like Glide', 'palette', () => { S.settings.look = 'Glide'; pushSettings(); save(); toast('Search pages use your theme now', { ic: 'palette' }); }], ['Background on websites', 'palette', () => { Glass.switchTo(!Glass.cfg().on); toast(Glass.cfg().on ? 'Your theme shows behind websites now' : 'Websites have their own background again', { ic: 'palette' }); }], ['Home page', 'house', () => goHome()], ['Search pages look like Brave', 'palette', () => { S.settings.look = 'Brave'; pushSettings(); save(); toast('Search pages look like Brave now', { ic: 'palette' }); }], ['Search pages look original', 'palette', () => { S.settings.look = 'Original'; pushSettings(); save(); toast('Search pages have their own look again', { ic: 'palette' }); }], ...Sound.names.map(n => [n === 'Off' ? 'Keyboard sounds off' : n + ' keyboard sound', 'keyboard', () => Sound.setKeys(n)]), ...WORLDS.names.map(n => [WORLDS[n].label + ' theme', 'palette', () => pickWorld(space(), n)]), ['Next theme', 'palette', () => { const s = space(), n = WORLDS.names; pickWorld(s, n[(n.indexOf(worldOf(s)) + 1) % n.length]); toast(WORLDS[s.world].label, { ic: 'palette', ms: 1400, key: 'world' }); }], ['Reopen closed tab', 'undo-2', reopen, '⇧⌘T'], ['Close other tabs', 'x', () => { const a = active(); for (const x of [...space().tabs]) if (x !== a?.id && !T.get(x).pinned) closeTab(T.get(x)); }], ['Sleep other tabs', 'moon', () => { let n = 0; for (const t of T.values()) if (t.wv && !visible().includes(t) && !t.playing && !Notes.uses(t)) { sleep(t, true); n++; } toast(n ? `${n} tab${n > 1 ? 's' : ''} put to sleep` : 'Every other tab is already asleep', { ic: 'moon' }); }],
];
function itemsFor(q, bar) {
  const raw = q; q = q.trim(); const low = q.toLowerCase(), out = [], seen = new Set(), add = x => { const k = x.url || x.title; if (seen.has(k)) return; seen.add(k); out.push(x); };
  const cmd = c => ({ icon: c[1], title: c[0], kind: KEYS(c[3] || ''), act: c[2] }), tabIt = t => ({ img: t.icon, host: hostOf(t.url), title: t.title || pretty(t.url), sub: hostOf(t.url), kind: 'Switch to tab', tab: t });
  if (!q) { if (!bar) return out; [...T.values()].filter(t => t !== active() && t.url && !t.tucked).sort((a, b) => b.last - a.last).slice(0, 4).forEach(t => add(tabIt(t))); commands().slice(1, 9 - out.length).forEach(c => add(cmd(c))); return out; }
  if (q[0] === '>') { const w = low.slice(1).trim(); commands().filter(c => c[0].toLowerCase().includes(w)).slice(0, 8).forEach(c => add(cmd(c))); out.noSuggest = true; return out; }
  const num = calc(q); if (num !== null) add({ icon: 'calculator', title: String(num), sub: q, kind: 'Copy', act: () => { glide.copy(String(num)); toast('Copied ' + num, { ic: 'check', ms: 1500 }); } });
  const url = asURL(q), words = low.split(/\s+/);
  const pool = [...HIST, ...S.bookmarks.map(b => ({ u: b.url, t: b.title, i: b.icon, n: 4, l: Date.now() })), ...S.shortcuts.map(b => ({ u: b.url, t: b.title, i: b.icon, n: 3, l: Date.now() }))];
  const now = Date.now(), hits = pool.map(x => { const p = pretty(x.u).toLowerCase(), hay = p + ' ' + (x.t || '').toLowerCase(); if (!words.every(w => hay.includes(w))) return null; return { x, p, s: Math.log2(1 + x.n) * 2 + 6 / (1 + (now - x.l) / 864e5) + (p.startsWith(low) ? 14 : 0) + ((x.t || '').toLowerCase().startsWith(low) ? 6 : 0) - p.length * .02 }; }).filter(Boolean).sort((a, b) => b.s - a.s);
  const best = hits.find(y => y.p.startsWith(low)); const histIt = y => ({ img: y.x.i, host: hostOf(y.x.u), title: y.x.t || y.p, sub: y.p, url: y.x.u, fill: y.p });
  if (best && num === null && !/\s/.test(raw)) { const host = hostOf(best.x.u); const root = !low.includes('/') && host.startsWith(low); const u = root ? new URL(best.x.u).origin + '/' : best.x.u; out.complete = root ? host : best.p; const known = pool.find(v => v.u === u); add({ img: known?.i || best.x.i, host, title: known?.t || out.complete, sub: out.complete, url: u, fill: out.complete }); }
  else if (url) add({ icon: 'globe', title: pretty(url), sub: 'Open site', url });
  add({ icon: 'search', title: q, sub: `Search ${S.settings.engine}`, url: searchURL(q) });
  if (!PRIVATE && !url && num === null && (words.length > 2 || /\?$/.test(q))) add({ icon: 'sparkle', title: q, sub: 'Ask the assistant', kind: '', url: 'glide:ask', act: () => Assist.ask(q) });
  [...T.values()].filter(t => t !== active() && t.url && !t.tucked && words.every(w => (t.title + ' ' + t.url).toLowerCase().includes(w))).slice(0, 2).forEach(t => add(tabIt(t)));
  const tm = !PRIVATE && (/^(?:(?:set|start)\s+)?(?:an?\s+)?(?:timer|alarm)\b.*(?:\d|hour|minute)/i.test(q) || /^\d[\w:. ]{0,24}\s(?:timer|alarm)$/i.test(q)) && q.length < 90 && Timers.parse(q); if (tm && (tm.ms || tm.at)) out.unshift({ icon: 'alarm-clock', title: tm.at ? `Set an alarm for ${new Date('2000-01-01T' + tm.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : `Start a timer: ${Timers.show(tm.ms)}`, sub: tm.name, kind: 'Timer', url: 'glide:timer', act: () => Timers.begin(tm) });
  const song = /^play\s+(.{2,80})$/i.exec(q); if (song) add({ icon: 'music', title: `Play “${song[1]}”`, sub: 'Glide Music', kind: 'Music', act: () => { Music.show(); Music.find(song[1]); } });
  if (low.length > 1) commands().filter(c => c[0].toLowerCase().split(' ').some(w => w.startsWith(low)) || c[0].toLowerCase().startsWith(low)).slice(0, 2).forEach(c => add(cmd(c)));
  hits.slice(0, 5).forEach(y => add(histIt(y))); const r = out.slice(0, 8); r.complete = out.complete; return r;
}
const suggest = q => S.settings.suggest && !PRIVATE && !asURL(q) && q[0] !== '>' ? glide.suggest(q) : Promise.resolve([]);
let barMode = 'here';
function choose(it, how, mode) {
  if (it.act) return it.act();
  if (it.tab) return mode === 'split' ? splitWith(it.tab) : activate(it.tab);
  if (mode === 'split' || how.side) { const cur = active(); if (isStart(cur)) return navigate(cur, it.url); const t = openTab(it.url, { how: 'quiet', after: cur }); return splitWith(t); }
  if (how.newTab) return openTab(it.url); const t = peek || active(); t ? navigate(t, it.url) : openTab(it.url);
}
const startOmni = new Omni($('#start-omni'), { items: q => itemsFor(q, false), suggest, searchURL, run: (it, how) => { startOmni.reset(); choose(it, how, 'here'); }, escape: () => startOmni.reset() });
const barOmni = new Omni($('#bar'), { items: q => itemsFor(q, true), suggest, searchURL, run: (it, how) => { const m = barMode; closeBar(true); choose(it, how, m); }, escape: () => closeBar() });
$('#start-q').addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== $('#start-q') && document.hasFocus()) startOmni.reset(startOmni.input.value); }, 150));
$('#start-q').addEventListener('focus', () => { if (startOmni.input.value) startOmni.query(startOmni.input.value); });
function openBar({ mode = 'here' } = {}) {
  closeOverlays('bar'); barMode = mode; const b = $('#bar'), t = target(); b.hidden = false; barOmni.input.placeholder = mode === 'split' ? 'Open what beside this page?' : 'Search, type an address, or run a command';
  barOmni.reset(mode === 'here' && !isStart(t) ? t.url : ''); $('#scrim').classList.add('on'); barOmni.show(itemsFor('', true)); barOmni.input.focus(); barOmni.input.select();
  const a = $('#addr').getBoundingClientRect(), r = b.getBoundingClientRect(), from = S.collapsed && !document.body.classList.contains('reveal') || mode === 'split' ? 'translateY(-26px) scale(.94)' : `translate(${(a.left - r.left) * .45}px,${(a.top - r.top) * .45}px) scale(.6)`;
  anim(b, [{ transformOrigin: '0 0', transform: from, opacity: 0 }, { transformOrigin: '0 0', transform: 'none', opacity: 1 }], 460, SPRING);
}
function closeBar(quiet) { const b = $('#bar'); if (b.hidden || b.closing) return; b.closing = true; $('#scrim').classList.remove('on'); barOmni.seq++; anim(b, [{ opacity: 1 }, { opacity: 0, transform: 'translateY(-10px) scale(.97)' }], 130, 'ease-in').onfinish = () => { b.hidden = true; b.closing = false; barOmni.reset(); focusPage(); }; }

$('#scrim').addEventListener('pointerdown', e => { e.preventDefault(); closeBar(); hideCard('#prefs'); Vault.close(); }); // clicking anywhere else puts it away
/* ---------- overview ---------- */
const ov = $('#overview');
function card(t) { const c = h('div.ovc' + (t.id === space().active ? '.on' : ''), { onclick: () => { activate(t); } }, h('div.shot', {}, t.thumb && !isStart(t) ? h('img', { src: t.thumb, alt: '', draggable: false }) : isStart(t) ? h('span.fav', {}, icon('sparkles')) : fav(t.icon, hostOf(t.url))), h('button.ib.cl', { 'aria-label': 'Close tab', onclick: e => { e.stopPropagation(); const cs = $$('.ovc', ov); const keep = cs.filter(x => x !== c); anim(c, [{ opacity: 1 }, { opacity: 0, scale: .75 }], 170, 'ease-in').onfinish = () => { S.wall ? c.remove() : flip(keep, () => c.remove()); closeTab(t); }; } }, icon('x').firstChild), h('div.cap', {}, isStart(t) ? h('span.fav', {}, icon('sparkles')) : fav(t.icon, hostOf(t.url)), h('span.t', {}, isStart(t) ? 'New Tab' : t.title || pretty(t.url)))); c.tab = t; return c; }
function renderOverview() { const q = $('.ov-search input').value.toLowerCase(), l = space().tabs.map(x => T.get(x)).filter(t => !q || (t.title + t.url).toLowerCase().includes(q)); $('.ov-head h2').textContent = space().name; const g = $('.ov-grid'), old = new Map($$('.ovc', g).map(c => [c.tab, c])); const had = [...old.values()]; const next = l.map(t => old.get(t) || card(t)); if (S.wall) { if (next.length !== g.children.length || next.some((c, i) => g.children[i] !== c)) g.replaceChildren(...next); wallSet(next); } else flip(had, () => g.replaceChildren(...next)); next.forEach(c => c.classList.toggle('on', c.tab.id === space().active)); if (!l.length) g.append(h('p.empty', {}, q ? 'No tabs match.' : 'No tabs open here yet.')); return next; }
/* the wall: cards on the inside of a cylinder that you spin by dragging or scrolling */
const wall = { rot: 0, v: 0, cards: [], raf: 0, R: 1000, step: .35, rows: 1, max: 0, moved: 0 };
function wallSet(cards, first) {
  const W = stage.clientWidth, H = stage.clientHeight; wall.cards = cards; wall.rows = cards.length > 6 && H > 560 ? 2 : 1; const cw = clamp(W * (wall.rows === 2 ? .25 : .33), 220, wall.rows === 2 ? 340 : 440); ov.style.setProperty('--cw', cw + 'px'); wall.R = W * 1.05; wall.step = (cw + 34) / wall.R; const cols = Math.ceil(cards.length / wall.rows); wall.max = (cols - 1) / 2 * wall.step; wall.lim = Math.max(0, wall.max - .3); wall.rowH = cw * .65 + 58;
  cards.forEach((c, i) => { const col = Math.floor(i / wall.rows), row = i % wall.rows; c.goal = col * wall.step - wall.max; c.gy = wall.rows === 1 ? 0 : (row - .5) * wall.rowH; c.classList.toggle('floor', row === wall.rows - 1); if (first || c.th === undefined) { c.th = c.goal; c.ty = c.gy; } }); if (first) { const a = cards.find(c => c.tab.id === space().active); wall.rot = a ? clamp(a.goal, -wall.lim, wall.lim) : 0; wall.v = 0; } wallGo();
}
function wallStep() {
  wall.raf = 0; if (!over && ov.hidden || !S.wall) return; let busy = Math.abs(wall.v) > .00005 || wall.held; wall.rot += wall.v; wall.v *= .93; const lim = wall.lim + .06; if (Math.abs(wall.rot) > lim) { wall.rot += (Math.sign(wall.rot) * lim - wall.rot) * .2; busy = true; }
  for (const c of wall.cards) { if (Math.abs(c.goal - c.th) + Math.abs(c.gy - c.ty) > .001) busy = true; c.th += (c.goal - c.th) * .16; c.ty += (c.gy - c.ty) * .16; const a = c.th - wall.rot, off = Math.abs(a) > 1.35; c.style.visibility = off ? 'hidden' : ''; if (off) continue; const ch = c.offsetHeight / 2; c.style.transform = `translate3d(${Math.sin(a) * wall.R}px,${c.ty - ch}px,${wall.R * (1 - Math.cos(a)) - 60}px) rotateY(${-a}rad)`; c.style.zIndex = Math.round(50 + Math.abs(a) * 20); }
  if (busy) wallGo();
}
const wallGo = () => { wall.raf ||= requestAnimationFrame(wallStep); };
ov.addEventListener('wheel', e => { if (!S.wall) return; e.preventDefault(); wall.v = clamp(wall.v + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * .00011, -.06, .06); wallGo(); }, { passive: false });
$('.ov-grid').addEventListener('pointerdown', e => { if (!S.wall || e.button || e.target.closest('.ib')) return; let x = e.clientX; wall.moved = 0; wall.held = true; wall.v = 0; const m = ev => { const d = ev.clientX - x; x = ev.clientX; wall.moved += Math.abs(d); wall.rot -= d / wall.R; wall.v = -d / wall.R * .7; wallGo(); }, u = () => { wall.held = false; removeEventListener('pointermove', m); removeEventListener('pointerup', u); wallGo(); }; addEventListener('pointermove', m); addEventListener('pointerup', u); });
$('.ov-grid').addEventListener('click', e => { if (S.wall && wall.moved > 6) { e.stopPropagation(); e.preventDefault(); } }, true);
function ovMode() { ov.classList.toggle('wall', S.wall); $('#ov-mode').replaceChildren(seg(['Wall', 'Grid'], S.wall ? 'Wall' : 'Grid', n => { S.wall = n === 'Wall'; for (const c of $$('.ovc', ov)) { c.style.cssText = ''; c.th = undefined; } ov.classList.toggle('wall', S.wall); const cs = $$('.ovc', ov); if (S.wall) wallSet(cs, true); cs.forEach((c, i) => anim(c, [{ opacity: 0, scale: .7 }, { opacity: 1, scale: 1 }], 480, SPRING, { delay: i * 22, fill: 'backwards' })); save(); })); }
function fly(c, out, done) { // the page itself lifts off the screen into its place on the wall, and back
  const s = $('.shot', c), img = $('img', s), a = stage.getBoundingClientRect(), b = s.getBoundingClientRect(), f = h('div.ov-fly', { style: { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px', 'background-image': img ? `url("${img.src}")` : 'none', 'background-color': 'var(--page)' } }); document.body.append(f); s.style.visibility = 'hidden';
  const full = { transform: 'none', borderRadius: '11px' }, small = { transform: `translate(${b.left - a.left}px,${b.top - a.top}px) scale(${b.width / a.width},${b.height / a.height})`, borderRadius: 12 * a.width / b.width + 'px' };
  anim(f, out ? [full, small] : [small, full], out ? 520 : 340, out ? SOFT : 'cubic-bezier(.3,0,.1,1)', { fill: 'forwards' }).onfinish = () => { s.style.visibility = ''; done?.(); if (out) f.remove(); else anim(f, [{ opacity: 1 }, { opacity: 0 }], 140).onfinish = () => f.remove(); };
}
async function toggleOverview(v = !over, to) {
  if (v === over) return; closeOverlays('over'); if (v && peek) closePeek(true);
  if (v) {
    const a = active(); if (a && !isStart(a)) await Promise.race([shoot(a), new Promise(r => setTimeout(r, 260))]);
    over = true; $('.ov-search input').value = ''; $('.ov-grid').replaceChildren(); ov.hidden = false; ovMode(); const cs = renderOverview(); if (S.wall) { wallSet(cs, true); cancelAnimationFrame(wall.raf); wallStep(); } anim($('.ov-head'), [{ opacity: 0, transform: 'translateY(-14px)' }, { opacity: 1, transform: 'none' }], 420, SOFT, { delay: 90, fill: 'backwards' });
    cs.forEach((c, i) => { if (c.tab === a) fly(c, true); else anim(c, [{ opacity: 0, scale: .6 }, { opacity: 1, scale: 1 }], 620, SPRING, { delay: 60 + i * 28, fill: 'backwards' }); }); Ambient.tick();
    $('.ov-search input').focus();
  } else {
    over = false; const c = $$('.ovc', ov).find(x => x.tab === (to || active())), end = () => { ov.hidden = true; Ambient.tick(); };
    if (c && !CALM) fly(c, false, end); else anim(ov, [{ opacity: 1 }, { opacity: 0 }], 180).onfinish = end; focusPage();
  }
}
$('.ov-search input').addEventListener('input', renderOverview);
$('.ov-search input').addEventListener('keydown', e => { if (e.key === 'Enter') { const c = $('.ovc', ov); if (c) activate(c.tab); } if (e.key === 'Escape') { e.stopPropagation(); toggleOverview(false); } });

/* ---------- page controls ---------- */
const allowed = t => S.settings.allowSites.includes((() => { try { return new URL(t.url).host; } catch { return ''; } })());
async function sitePop() {
  const t = target(); if (isStart(t)) return; if (Music.is(t)) return toast('This page is part of Glide', { ic: 'music' }); const host = hostOf(t.url), secure = /^https:/.test(t.url), on = S.settings.adblock && !allowed(t), zaps = S.zaps[host]?.length || 0; let origin = ''; try { origin = new URL(t.url).origin; } catch {}
  const zoomV = h('span.v', {}, Math.round((t.ready ? t.wv.getZoomFactor() : 1) * 100) + '%'), z = d => { zoom(d, true); zoomV.textContent = Math.round(t.wv.getZoomFactor() * 100) + '%'; };
  const act = (n, ic, f, on2) => h('button', { className: on2 ? 'on' : '', onclick: () => { hidePop(); f(); } }, icon(ic), n), mem = h('small', {}, '…');
  const sw = h('button.sw' + (on ? '.on' : ''), { role: 'switch', 'aria-checked': on, 'aria-label': 'Block ads and trackers here', onclick: () => { const x = new URL(t.url).host, l = S.settings.allowSites; if (!S.settings.adblock) { S.settings.adblock = true; } else l.includes(x) ? l.splice(l.indexOf(x), 1) : l.push(x); sw.classList.toggle('on', !allowed(t)); pushSettings(); save(); setTimeout(() => reload(true), 260); } });
  const perms = h('div');
  pop($('#addr'), h('div.pop-h', {}, fav(t.icon, host), h('div', {}, h('b', {}, host), h('span', {}, secure ? 'Connection is encrypted' : 'Not encrypted. Don’t type passwords here.'))),
    h('div.shieldrow', {}, icon(on ? 'shield-check' : 'shield'), h('div', {}, h('b', {}, on ? `${t.blocked || 'Nothing'} blocked` : 'Blocking is off here'), h('span', {}, 'Ads and trackers')), sw),
    h('div.acts', {}, act('Reader', 'book-open', reader), act('Zap', 'zap', zap), act('Dim', 'moon', dim, S.dims[host]), act('Pop out', 'picture-in-picture-2', () => pip()), act('Snap', 'camera', snap), act('Snip', 'crop', () => Snip.open()), h('button', { className: Glass.B.has(t) ? 'on' : '', onclick: () => pop($('#addr'), Glass.controls(t)) }, icon('palette'), 'Background'), !PRIVATE && act('Passwords', 'key-round', () => Vault.open()), !PRIVATE && act('Notes', 'notebook-pen', () => Notes.open()), act(bookmarked(t.url) ? 'Saved' : 'Bookmark', 'bookmark', bookmark, !!bookmarked(t.url))),
    h('div.line', { style: { 'margin-top': '8px' } }, h('span', {}, 'Zoom'), h('button.ib', { 'aria-label': 'Zoom out', onclick: () => z(-1) }, icon('minus').firstChild), zoomV, h('button.ib', { 'aria-label': 'Zoom in', onclick: () => z(1) }, icon('plus').firstChild)),
    zaps > 0 && h('div.line', {}, h('span', {}, `${zaps} thing${zaps > 1 ? 's' : ''} zapped`), h('button.link', { onclick: () => { delete S.zaps[host]; save(); hidePop(); reload(); } }, 'Bring back')), perms, Smooth.row(t), Games.row(t), Cheats.cfg().on && Cheats.can(t) && h('div.line.lt', {}, h('span', {}, 'Cheats', h('small', {}, 'For games you play alone. Key: ' + Cheats.show())), h('button.link', { onclick: () => { hidePop(); Cheats.toggle(t); } }, t.ch?.el ? 'Close' : 'Open')), h('div.line', {}, h('span', {}, 'Memory'), mem, h('button.link', { onclick: () => Smooth.panel() }, 'All tabs')));
  glide.mem(t.wcId).then(m => mem.textContent = m ? m + ' MB' : '');
  const names = { 'media:audio': 'Microphone', 'media:video': 'Camera', 'media:audio+video': 'Camera and microphone', notifications: 'Notifications', midi: 'MIDI', 'clipboard-read': 'Clipboard' };
  for (const p of await glide.sitePerms(origin, t.wcId)) perms.append(h('div.line', {}, h('span', {}, names[p.name] || p.name.replace('openExternal:', 'Open app: ')), h('small', {}, p.now ? 'Allowed for now' : p.allow ? 'Allowed' : 'Blocked'), h('button.link', { onclick: e => { glide.forgetPerm(p.key, t.wcId); e.target.parentElement.remove(); } }, 'Reset')));
}
const ZOOMS = [.25, .33, .5, .67, .75, .8, .9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3];
function zoom(d, quiet) { const t = target(); if (!live(t)) return; const z = t.wv.getZoomFactor(), i = ZOOMS.reduce((b, v, n) => Math.abs(v - z) < Math.abs(ZOOMS[b] - z) ? n : b, 0), n = d ? ZOOMS[clamp(i + d, 0, ZOOMS.length - 1)] : 1; t.wv.setZoomFactor(n); if (!quiet) toast(Math.round(n * 100) + '%', { ic: 'search', ms: 1000, key: 'zoom' }); }
async function reader() { const t = target(); if (!live(t)) return; const r = await run(t, PageTools.reader()); if (r === 'none') toast('No article to read on this page', { ic: 'book-open' }); else if (r === 'fail' || r === null) toast('This page doesn’t allow reader view', { ic: 'book-open' }); }
async function pip(t = target()) { if (!live(t)) return; const r = await run(t, PageTools.pip, true); if (r === 'none') toast('No video on this page', { ic: 'picture-in-picture-2' }); else if (r === 'fail' || r === null) toast('This video can’t pop out', { ic: 'picture-in-picture-2' }); }
async function snap() { const t = target(); if (!live(t)) return; const r = await glide.snap(t.wcId); if (!r) return; anim(t.view, [{ filter: 'brightness(1)' }, { filter: 'brightness(1.12)', transform: 'scale(.992)' }, { filter: 'brightness(1)', transform: 'none' }], 320); toast('Saved and copied', { img: r.thumb, action: ['Show', () => glide.reveal(r.file)] }); }
function copyLink(t = target()) { if (isStart(t)) return; glide.copy(t.url); toast('Link copied', { ic: 'link', ms: 1500 }); }
function bookmark() { const t = target(); if (isStart(t)) return; const b = bookmarked(t.url); if (b) S.bookmarks.splice(S.bookmarks.indexOf(b), 1); else S.bookmarks.unshift({ url: t.url, title: t.title, icon: t.icon }); toast(b ? 'Bookmark removed' : 'Bookmarked', { ic: 'bookmark', ms: 1600 }); save(); }
async function dim() { const t = target(); if (!live(t)) return; const k = hostOf(t.url); if (S.dims[k]) delete S.dims[k]; else S.dims[k] = 1; save(); for (const x of T.values()) if (x.ready && hostOf(x.url) === k) paintDim(x); if (t === peek) paintDim(t); }
async function paintDim(t) { const want = !!S.dims[hostOf(t.url)]; if (want && !t.dimKey) t.dimKey = await t.wv.insertCSS(PageTools.dimCSS).catch(() => null); else if (!want && t.dimKey) { t.wv.removeInsertedCSS(t.dimKey).catch(() => {}); t.dimKey = null; } }
function applySite(t) { t.dimKey = null; paintDim(t); const z = S.zaps[hostOf(t.url)]; if (z?.length) t.wv.insertCSS(z.map(s => s + '{display:none!important}').join('\n')).catch(() => {}); }
let zapping = null;
async function zap() {
  const t = target(); if (!live(t)) return toast('Open a page first', { ic: 'zap' }); if (zapping) return stopZap(); zapping = t; $('#zapbar').hidden = false; t.wv.focus();
  while (zapping === t && live(t)) { const z = await run(t, PageTools.zapPick); if (!z || zapping !== t) break; const shot = await glide.capture(t.wcId, Math.round(t.view.clientWidth * 1.5)), k = hostOf(t.url); PageTools.dust(shot, z, t.view); await t.wv.insertCSS(z.sel + '{display:none!important}').catch(() => {}); (S.zaps[k] ||= []).push(z.sel); save(); $('#zapbar span').textContent = 'Gone for good. Zap anything else?'; }
  if (zapping === t) stopZap();
}
function stopZap() { const t = zapping; zapping = null; $('#zapbar').hidden = true; $('#zapbar span').textContent = 'Click anything you never want to see again'; if (live(t)) run(t, PageTools.zapStop); }
$('#zapbar button').onclick = stopZap;

/* find */
const fnd = $('#find'), fq = $('#find input'); let lastFind = '';
function openFind() { const t = target(); if (!live(t)) return; fnd.hidden = false; fq.value = lastFind; fq.focus(); fq.select(); if (lastFind) findGo(); }
function findGo(fwd = true, next = false) { const t = target(); lastFind = fq.value; if (!live(t)) return; if (!fq.value) { t.wv.stopFindInPage('clearSelection'); $('#find span').textContent = ''; return; } t.wv.findInPage(fq.value, { forward: fwd, findNext: !next }); }
function closeFind() { if (fnd.hidden) return; fnd.hidden = true; for (const t of visible()) if (live(t)) t.wv.stopFindInPage('keepSelection'); focusPage(); }
fq.addEventListener('input', () => findGo()); fq.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); findGo(!e.shiftKey, true); } if (e.key === 'Escape') { e.stopPropagation(); closeFind(); } }); fnd.addEventListener('submit', e => e.preventDefault());
{ const [p, n, x] = $$('#find button'); p.onclick = () => findGo(false, true); n.onclick = () => findGo(true, true); x.onclick = closeFind; }

/* two-finger swipe between pages */
const sw = $('#swipe');
function swiping(t, v) {
  const isBack = v < 0, st = !$('#b-back').disabled, ok = isBack ? st : !$('#b-fwd').disabled; if (!ok || !visible().includes(t) && t !== peek) return; const p = clamp(Math.abs(v) / 260, 0, 1); if (p < .06) return;
  sw.getAnimations().forEach(a => a.cancel()); if (sw.dir !== isBack) { sw.dir = isBack; sw.replaceChildren(icon(isBack ? 'arrow-left' : 'arrow-right')); } sw.style.left = isBack ? '0' : 'auto'; sw.style.right = isBack ? 'auto' : '0'; sw.style.opacity = Math.min(1, p * 1.6); sw.style.transform = `translateX(${(isBack ? 1 : -1) * (-50 + p * 74)}px) scale(${.7 + p * .3 + (p === 1 ? .12 : 0)})`; sw.classList.toggle('ready', p === 1);
}
function swipeEnd(t, v) { const go = sw.classList.contains('ready'); if (sw.style.opacity > 0) { anim(sw, [{ opacity: sw.style.opacity }, { opacity: 0, transform: `translateX(${sw.dir ? -50 : 50}px) scale(.7)` }], 260, 'ease-out'); sw.style.opacity = 0; sw.classList.remove('ready'); } if (go) v < 0 ? back(t) : forward(t); }

/* ---------- popovers, library, settings ---------- */
const popEl = $('#pop'); let popFor = null;
function pop(anchor, ...kids) {
  popEl.classList.remove('tpop');  popFor = anchor; popEl.replaceChildren(...kids.filter(Boolean)); popEl.hidden = false; const r = anchor.getBoundingClientRect(), w = 296, hh = popEl.offsetHeight, below = r.bottom + 6 + hh < innerHeight; popEl.style.left = clamp(r.left, 10, innerWidth - w - 10) + 'px'; popEl.style.top = (below ? r.bottom + 6 : Math.max(10, r.top - hh - 6)) + 'px'; popEl.style.transformOrigin = below ? '40px 0' : '40px 100%';
  anim(popEl, [{ opacity: 0, transform: `scale(.86) translateY(${below ? -8 : 8}px)` }, { opacity: 1, transform: 'none' }], 420, SPRING);
}
function hidePop() { if (popEl.hidden || popEl.going) return; popEl.going = true; anim(popEl, [{ opacity: 1 }, { opacity: 0, transform: 'scale(.95)' }], 120, 'ease-in').onfinish = () => { popEl.hidden = true; popEl.going = false; }; }
addEventListener('pointerdown', e => { if (!popEl.hidden && !popEl.contains(e.target) && !popFor?.contains(e.target)) hidePop(); if (!$('#library').hidden && !e.target.closest('#library,#b-lib,#toasts')) hideCard('#library'); }, true);
function seg(names, cur, f) {
  const th = h('span.th'), el = h('div.seg', {}, th, names.map(n => h('button', { className: n === cur ? 'on' : '', onclick: e => { $$('button', el).forEach(b => b.classList.toggle('on', b === e.currentTarget)); place(); f(n); } }, n))), place = () => { const b = $('button.on', el); if (b) { th.style.width = b.offsetWidth + 'px'; th.style.transform = `translateX(${b.offsetLeft}px)`; } }; requestAnimationFrame(place); return el;
}
const hideCard = s => { const e = $(s); if (e.hidden) return; if (s === '#prefs') $('#scrim').classList.remove('on'); anim(e, [{ opacity: 1 }, { opacity: 0, transform: s === '#library' ? 'translateX(40px)' : 'scale(.96)' }], 150, 'ease-in').onfinish = () => { e.hidden = true; }; };
let libTab = 'History';
function library(tab = libTab) {
  const L = $('#library'), was = !L.hidden; closeOverlays('library'); libTab = tab; const q = h('input.lsearch', { placeholder: 'Search', spellcheck: false, oninput: () => fill() }), box = h('div.lscroll');
  const go = u => e => { if (e.target.closest('.ib')) return; hideCard('#library'); const a = active(); MOD(e) ? openTab(u, { how: 'background' }) : isStart(a) ? choose({ url: u }, {}) : openTab(u); };
  const row = (o, del) => h('div.li', { onclick: go(o.url) }, fav(o.icon, hostOf(o.url)), h('div.tx', {}, h('b', {}, o.title || pretty(o.url)), h('span', {}, o.sub)), h('button.ib', { 'aria-label': 'Remove', onclick: e => { const r = e.currentTarget.parentElement; del(); anim(r, [{ opacity: 1 }, { opacity: 0, transform: 'translateX(30px)' }], 160).onfinish = () => { const sib = $$('.li', box).filter(x => x !== r); flip(sib, () => r.remove()); }; } }, icon('x').firstChild));
  function fill() {
    const w = q.value.toLowerCase(), ok = (...s) => s.join(' ').toLowerCase().includes(w), out = []; q.style.display = libTab === 'Downloads' ? 'none' : '';
    if (libTab === 'History') { let day = ''; const td = new Date().toDateString(), yd = new Date(Date.now() - 864e5).toDateString(); for (const x of HIST.filter(x => ok(x.u, x.t)).slice(0, 300)) { const d = new Date(x.l), k = d.toDateString(); if (k !== day) { day = k; out.push(h('h4', {}, k === td ? 'Today' : k === yd ? 'Yesterday' : d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }))); } out.push(row({ url: x.u, title: x.t, icon: x.i, sub: d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) + ', ' + pretty(x.u) }, () => { HIST.splice(HIST.indexOf(x), 1); saveHist(); })); } if (!out.length) out.push(h('p.empty', {}, PRIVATE ? 'Private windows don’t keep history.' : w ? 'Nothing matches.' : 'Pages you visit show up here.')); }
    if (libTab === 'Bookmarks') { for (const b of S.bookmarks.filter(b => ok(b.url, b.title))) out.push(row({ ...b, sub: pretty(b.url) }, () => { S.bookmarks.splice(S.bookmarks.indexOf(b), 1); save(); })); if (!out.length) out.push(h('p.empty', {}, w ? 'Nothing matches.' : KEYS('Press ⌘D') + ' on a page to save it here.')); }
    if (libTab === 'Downloads') { for (const d of downloads) out.push(dlRow(d)); if (!out.length) out.push(h('p.empty', {}, 'Files you download show up here.')); }
    box.replaceChildren(...out);
  }
  L.refresh = fill; L.replaceChildren(seg(['History', 'Bookmarks', 'Downloads'], libTab, n => { libTab = n; q.value = ''; fill(); anim(box, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], 320); }), q, box); L.hidden = false; fill(); if (!was) anim(L, [{ opacity: 0, transform: 'translateX(60px)' }, { opacity: 1, transform: 'none' }], 480, SPRING); if (libTab !== 'Downloads') q.focus();
}
const size = b => b > 1e9 ? (b / 1e9).toFixed(1) + ' GB' : b > 1e6 ? (b / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB';
function dlRow(d) { const act = d.state === 'active' || d.state === 'paused', pct = d.total ? d.got / d.total * 100 : 0; return h('div.li', { onclick: e => { if (!e.target.closest('.ib') && d.state === 'done') glide.dl(d.id, 'show', d.file).then(ok => ok || toast('That file was moved or deleted', { ic: 'folder-open' })); } }, h('span.fav', {}, icon(act ? 'download' : d.state === 'done' ? 'check' : 'triangle-alert')), h('div.tx', {}, h('b', {}, d.name), h('span', {}, act ? `${size(d.got)}${d.total ? ' of ' + size(d.total) : ''}` : d.state === 'done' ? size(d.got) + (WIN ? ', show in folder' : ', show in Finder') : d.state === 'cancelled' ? 'Cancelled' : 'Didn’t finish'), act && h('div.meter', {}, h('i', { style: { width: pct + '%' } }))), h('button.ib', { 'aria-label': act ? 'Cancel' : 'Remove from list', onclick: () => { if (act) glide.dl(d.id, 'cancel'); else { downloads.splice(downloads.indexOf(d), 1); save(); $('#library').refresh?.(); } } }, icon('x').firstChild)); }
function onDownload(m) {
  let d = downloads.find(x => x.id === m.id); const fresh = !d; if (fresh) { d = {}; downloads.unshift(d); } const was = d.state; Object.assign(d, { id: m.id, name: m.name, file: m.file, url: m.url, got: m.got, total: m.total, state: m.state });
  if (fresh) { const b = $('#b-lib').getBoundingClientRect(), f = h('div', { style: { position: 'fixed', left: '0', top: '0', 'z-index': 80, color: 'var(--accent)' } }, icon('download')); document.body.append(f); anim(f, [{ transform: `translate(${innerWidth * .6}px,${innerHeight * .4}px) scale(2.6)`, opacity: 0 }, { transform: `translate(${innerWidth * .5}px,${innerHeight * .34}px) scale(2.6)`, opacity: 1, offset: .25 }, { transform: `translate(${b.left + 6}px,${b.top + 6}px) scale(1)`, opacity: 1 }], 800, 'cubic-bezier(.5,0,.2,1)').onfinish = () => { f.remove(); anim($('#b-lib'), [{ scale: 1.5 }, { scale: 1 }], 500, SPRING); }; }
  if (m.state === 'done' && was !== 'done') toast(`${m.name} downloaded`, { ic: 'check', action: ['Show', () => glide.dl(m.id, 'show', m.file)] }); if (m.state === 'failed') toast(`${m.name} didn’t finish`, { ic: 'triangle-alert' });
  if (!$('#library').hidden && libTab === 'Downloads') $('#library').refresh(); save();
}
let prefTab = 'General';
async function prefs(tab) {
  const P = $('#prefs'); if (!P.hidden && !tab) return hideCard('#prefs'); if (tab) prefTab = tab; const was = !P.hidden; if (!was) closeOverlays(); const c = S.settings, set = (k, v) => { c[k] = v; pushSettings(); save(); };
  const line = (t, s, ctl) => h('div.line', {}, h('span', {}, t, s && h('small', {}, s)), ctl), sw2 = k => h('button.sw' + (c[k] ? '.on' : ''), { role: 'switch', 'aria-label': k, onclick: e => { set(k, !c[k]); e.currentTarget.classList.toggle('on', c[k]); } });
  const cap = s => s[0].toUpperCase() + s.slice(1), def = await glide.isDefault(), sl = { Never: 0, '15 min': 15, '30 min': 30, '2 hr': 120 }; let sure = false;
  if (!PRIVATE) await Dot.look(); const PAGES = {
    General: () => [line('Your name', 'Used for the start page greeting', h('input', { type: 'text', value: c.name, placeholder: INFO.user, 'aria-label': 'Your name', spellcheck: false, oninput: e => { set('name', e.target.value.trim()); greet(); } })), line('Search with', null, seg(Object.keys(ENGINES), c.engine, n => set('engine', n))), line('Search suggestions', 'What you type is sent to DuckDuckGo to get ideas', sw2('suggest')), line('Sleep unused tabs', 'They rest and stay how you left them', seg(Object.keys(sl), Object.keys(sl).find(k => sl[k] === c.sleepMin) || '30 min', n => set('sleepMin', sl[n]))), line('Auto optimizer', 'Makes heavy pages lighter, and pauses hidden tabs that work hard for nothing', h('button.sw' + (Smooth.cfg().on ? '.on' : ''), { role: 'switch', 'aria-label': 'Auto optimizer', 'aria-checked': String(Smooth.cfg().on), onclick: e => { Smooth.turn(!Smooth.cfg().on); e.currentTarget.classList.toggle('on', Smooth.cfg().on); e.currentTarget.setAttribute('aria-checked', String(Smooth.cfg().on)); } })), ...Cheats.rows(line), 
      !PRIVATE && line('Default browser', def ? 'Links open in Glide' : null, def ? icon('check') : h('button.btn', { onclick: async () => { await glide.makeDefault(); } }, 'Make default')), Update.row()],
    ...(Sync.ready ? { Account: () => Sync.page(line) } : {}),
    Look: () => [!PRIVATE && line('Pepper mode', 'All of Glide in blossom. Tabs open on a gust of petals, and pages that close turn into them', h('button.sw' + (Pepper.on() ? '.on' : ''), { role: 'switch', 'aria-label': 'Pepper mode', 'aria-checked': String(Pepper.on()), onclick: () => { Pepper.turn(!Pepper.on()); prefs('Look'); } })), PRIVATE ? line('Appearance', 'Incognito is always dark', h('small', {}, 'Dark')) : line('Appearance', Pepper.on() ? 'Pepper mode is always dark. This counts when it’s off' : shade() !== c.theme ? 'White blossom is always light. This counts in your other spaces' : null, seg(['System', 'Light', 'Dark'], cap(c.theme), n => { set('theme', n.toLowerCase()); setTimeout(World.tint, 120); })), line('Theme', 'What moves behind a new tab, for this space', h('button.btn', { onclick: e => { const b = e.currentTarget, p = worldPicks(space()); p.addEventListener('click', () => { b.textContent = WORLDS[worldOf(space())].label; }); pop(b, p); } }, WORLDS[worldOf(space())].label)), line('Search pages', 'Google, Bing, DuckDuckGo and Brave. The results and answers stay theirs', seg(['Glide', 'Brave', 'Original'], c.look, n => set('look', n))), line('Background on websites', 'Your theme behind every page. Glide checks each page, so words, pictures and videos stay clear', h('button.sw' + (Glass.cfg().on ? '.on' : ''), { role: 'switch', 'aria-label': 'Background on websites', onclick: e => { Glass.switchTo(!Glass.cfg().on); e.currentTarget.classList.toggle('on', Glass.cfg().on); } })), line('Moving background', 'Petals, rain and water keep moving behind websites. Turn it off for a still picture', h('button.sw' + (Glass.cfg().move ? '.on' : ''), { role: 'switch', 'aria-label': 'Moving background', onclick: e => { Glass.setMove(!Glass.cfg().move); e.currentTarget.classList.toggle('on', Glass.cfg().move); } })), line('Microsoft apps', 'Also in Word, Excel, PowerPoint and OneNote: clear around the page, faint on the white paper', h('button.sw' + (Glass.cfg().office ? '.on' : ''), { role: 'switch', 'aria-label': 'Background in Microsoft apps', onclick: e => { Glass.setOffice(!Glass.cfg().office); e.currentTarget.classList.toggle('on', Glass.cfg().office); } })), line('Background opacity', null, Glass.slider('Background opacity', 'amount', 5, 90)), line('Background blur', null, Glass.slider('Background blur', 'blur', 0, 50)), line('How much of the page', 'A lot also shows it through boxes and bars', Glass.seg()), line('When a page closes', null, seg(PageFX.kinds, c.closeFx, n => set('closeFx', n))), line('Match page colours', 'The window picks up colours from the page and videos', sw2('ambient')), line('Music in the sidebar', 'A small player above your spaces', h('button.sw' + (c.mini !== false ? '.on' : ''), { role: 'switch', 'aria-label': 'Music in the sidebar', onclick: e => { set('mini', c.mini === false); e.currentTarget.classList.toggle('on', c.mini); Music.small(); paintPlaying(); } })), line('YouTube’s little player', 'Songs play in a small video in the corner, where you can see it. Fewer ads', h('button.sw' + (c.songBox ? '.on' : ''), { role: 'switch', 'aria-label': 'YouTube’s little player', onclick: e => { Music.boxed(!c.songBox); e.currentTarget.classList.toggle('on', c.songBox); } })), line('Launch animation', null, sw2('intro')), line('Reduce motion', 'Also turns the effects above off', sw2('calm'))],
    Sound: () => Sound.panel(line, sw2),
    ...(!PRIVATE ? { Dot: () => Dot.page(line) } : {}),
    Privacy: () => [line('Block ads and trackers', 'Turn it off for one site from page controls', sw2('adblock')), 
      !PRIVATE && line('Google accounts', Accounts.list().map(a => a.email).join(', ') || 'Accounts you sign in to are listed here', h('button.btn', { onclick: e => Accounts.list().length ? Accounts.menu(e.currentTarget) : (hideCard('#prefs'), Accounts.add()) }, Accounts.list().length ? 'Show' : 'Add')),
      !PRIVATE && line('Passwords', 'Encrypted on this computer. Glide offers to save them and fills them in', h('button.btn', { onclick: () => Vault.open() }, 'Open')),
      line('Browsing data', 'History, cookies and cached files. Signs you out of sites.', h('button.btn', { onclick: async e => { const b = e.target; if (!sure) { sure = true; b.textContent = 'Clear it all?'; return; } b.textContent = 'Clearing…'; HIST = []; saveHist(); await glide.clearData(); Accounts.clear(); b.textContent = 'Cleared'; sure = false; } }, 'Clear…'))],
  };
  const page = h('div.pg'), show = (n, first) => { prefTab = n; const a = page.offsetHeight; page.replaceChildren(...PAGES[n]().filter(Boolean)); if (first) return; const b = page.offsetHeight; anim(page, [{ height: a + 'px' }, { height: b + 'px' }], 360); [...page.children].forEach((x, i) => anim(x, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], 320, SOFT, { delay: i * 22, fill: 'backwards' })); };
  P.replaceChildren(h('div.ph', {}, h('h2', {}, 'Settings'), h('button.ib', { 'aria-label': 'Close settings', onclick: () => hideCard('#prefs') }, icon('x').firstChild)), seg(Object.keys(PAGES), prefTab, n => show(n)), page); show(prefTab, true); if (was) return;
  P.hidden = false; $('#scrim').classList.add('on'); anim(P, [{ opacity: 0, transform: 'scale(.92) translateY(14px)' }, { opacity: 1, transform: 'none' }], 460, SPRING);
}
function closeOverlays(except) { if (except !== 'bar') closeBar(true); hidePop(); hideCard('#prefs'); Vault.close(); Vault.hideField(); if (except !== 'library') hideCard('#library'); if (over && except !== 'over' && except !== 'bar' && except !== 'library') toggleOverview(false); if (zapping) stopZap(); }

/* permission questions */
const asks = [];
function ask(m) { asks.push(m); if (asks.length === 1) nextAsk(); }
function nextAsk() {
  const m = asks[0], box = $('#perm'); box.replaceChildren(); if (!m) return; const host = hostOf(m.origin), v = m.media.includes('video'), a = m.media.includes('audio'), app = m.external.split(':')[0];
  const [ic, txt] = { media: [v ? 'video' : 'mic', `wants to use your ${v && a ? 'camera and microphone' : v ? 'camera' : 'microphone'}`], notifications: ['bell', 'wants to send you notifications'], midi: ['music', 'wants to use your MIDI devices'], 'clipboard-read': ['clipboard', 'wants to read what you copied'], openExternal: ['external-link', `wants to open another app (${app})`] }[m.permission];
  const keep = h('button.sw', { role: 'switch', 'aria-label': 'Remember', onclick: e => e.currentTarget.classList.toggle('on') }), done = ok => { glide.permission(m.id, ok, keep.classList.contains('on')); asks.shift(); anim(box.firstChild, [{ opacity: 1 }, { opacity: 0, transform: 'translateY(-14px)' }], 150, 'ease-in').onfinish = nextAsk; };
  box.append(h('div.card', {}, h('div.top', {}, icon(ic), h('p', {}, h('b', {}, host), ' ' + txt)), h('div.r', { style: { 'align-items': 'center' } }, !PRIVATE && keep, !PRIVATE && h('small', {}, 'Remember'), h('span.grow'), h('button.btn', { onclick: () => done(false) }, 'Don’t allow'), h('button.btn.pri', { onclick: () => done(true) }, 'Allow'))));
}

/* toasts and tooltips */
function toast(text, { ic, img, action, ms = 3200, key } = {}) {
  const box = $('#toasts'), old = key && $(`[data-key=${key}]`, box); if (old) { $('span', old).textContent = text; old.bump(); return; }
  const el = h('div.card.toast', { 'data-key': key }, img ? h('img', { src: img, alt: '' }) : ic && icon(ic), h('span', {}, text), action && h('button', { onclick: () => { action[1](); bye(); } }, action[0]), h('button.ib.tx', { 'aria-label': 'Dismiss', onclick: () => bye() }, icon('x').firstChild)); let t, gone = false; const bye = () => { clearTimeout(t); if (gone) return; gone = true; el.style.pointerEvents = 'none'; el.removeAttribute('data-key'); anim(el, [{ opacity: 1 }, { opacity: 0, transform: 'translateX(30px)' }], 180, 'ease-in').onfinish = () => { flip([...box.children].filter(x => x !== el), () => el.remove()); }; };
  el.bump = () => { clearTimeout(t); if (!gone) t = setTimeout(bye, ms); }; el.onpointerenter = () => clearTimeout(t); el.onpointerleave = el.bump; flip([...box.children], () => box.append(el)); while (box.children.length > 3) box.firstChild.remove(); anim(el, [{ opacity: 0, transform: 'translateY(26px) scale(.9)' }, { opacity: 1, transform: 'none' }], 480, SPRING); el.bump();
}
const tt = $('#tiptool'); let ttT;
document.addEventListener('pointerover', e => { const b = e.target.closest?.('[data-tip]'); clearTimeout(ttT); if (!b) { tt.classList.remove('on'); return; } ttT = setTimeout(() => { tt.textContent = KEYS(b.dataset.tip); const r = b.getBoundingClientRect(), w = tt.offsetWidth; tt.style.left = clamp(r.left + r.width / 2 - w / 2, 8, innerWidth - w - 8) + 'px'; tt.style.top = (r.bottom + 34 > innerHeight ? r.top - 28 : r.bottom + 6) + 'px'; tt.classList.add('on'); }, 450); });
document.addEventListener('pointerdown', () => { clearTimeout(ttT); tt.classList.remove('on'); }, true);

/* ---------- start page ---------- */
function greet() { const d = new Date(), hr = d.getHours(), n = S.settings.name || (PRIVATE ? '' : INFO.user), g = hr < 5 ? 'Up late' : hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening'; $('#clock').textContent = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M/i, ''); $('#greet').textContent = PRIVATE ? 'You’re incognito.' : Focus.line() || `${g}${n ? ', ' + n : ''}. It’s ${d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}.`; }
setInterval(() => S && greet(), 5000);
/* ---------- Google accounts: who is signed in, and switching between them ---------- */
const Accounts = (() => {
  const GO = [['Gmail', 'https://mail.google.com/mail/'], ['YouTube', 'https://www.youtube.com/'], ['Drive', 'https://drive.google.com/'], ['Classroom', 'https://classroom.google.com/'], ['Docs', 'https://docs.google.com/']], list = () => S.accounts ||= [];
  const face = a => { const e = h('span.face', { style: { '--fh': [...a.email].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 360, 7) } }, (a.name || a.email)[0].toUpperCase()); if (a.pic) { const i = h('img', { src: a.pic, alt: '', referrerPolicy: 'no-referrer' }); i.onerror = () => i.remove(); e.append(i); } return e; };
  const link = (a, url = GO[0][1]) => `https://accounts.google.com/AccountChooser?Email=${encodeURIComponent(a.email)}&continue=${encodeURIComponent(url)}`; // straight in when signed in, asks for the password when not
  const open = (a, url, o) => { hidePop(); choose({ url: link(a, url) }, o || {}); }, add = () => { hidePop(); choose({ url: 'https://accounts.google.com/AddSession?continue=' + encodeURIComponent('https://www.google.com/') }, {}); };
  function paint() { const b = $('#accts'); if (PRIVATE) return; const l = list(); b.hidden = false; if (Sync.me) return b.replaceChildren(h('span.faces', {}, face(Sync.me)), Sync.me.name || Sync.me.email.split('@')[0]); b.replaceChildren(...(l.length ? [h('span.faces', {}, l.slice(0, 3).map(face)), l.length === 1 ? l[0].name || l[0].email.split('@')[0] : `${l.length} accounts`] : [icon(Sync.ready ? 'user' : 'plus'), Sync.ready ? 'Account' : 'Google account'])); }
  function found({ email, name, pic }) { const l = list(), was = l.find(a => a.email === email); if (was) { const same = (!name || was.name === name) && (!pic || was.pic === pic); was.name = name || was.name; was.pic = pic || was.pic; if (same) return; } else { l.push({ email, name, pic }); toast(`Saved ${email}`, { ic: 'check', ms: 5000, action: ['Don’t save', () => forget(email)] }); } paint(); save(); }
  function forget(email) { S.accounts = list().filter(a => a.email !== email); (S.noAccounts ||= []).push(email); paint(); save(); }
  function menu(anchor) { const l = list(); if (!l.length && anchor === $('#accts') && !Sync.ready) return add();
    pop(anchor, Sync.ready && Sync.row(), h('h4', {}, 'Google accounts'), ...l.map(a => { const row = h('div.acct', {}, face(a), h('span', {}, h('b', {}, a.name || a.email.split('@')[0]), h('small', {}, a.email)), h('button.ib', { 'aria-label': `Remove ${a.email} from this list`, 'data-tip': 'Remove from this list', onclick: () => { forget(a.email); hidePop(); toast(`Removed ${a.email}`, { ic: 'trash-2', ms: 7000, action: ['Undo', () => { S.noAccounts = S.noAccounts.filter(x => x !== a.email); list().push(a); paint(); save(); }] }); } }, icon('x')), h('div.apps', {}, GO.slice(0, 4).map(([n, u]) => h('button', { onclick: e => open(a, u, { newTab: MOD(e) }) }, n)))); return row; }), h('button.li', { onclick: add }, icon('plus'), h('span.t', {}, 'Add another account')), h('p.tiny', {}, 'You stay signed in when you close Glide. Passwords are never saved.')); }
  $('#accts').addEventListener('click', e => menu(e.currentTarget));
  return { paint, menu, add, list, link, GO, face, found: a => { if (a.fresh) S.noAccounts = (S.noAccounts || []).filter(x => x !== a.email); if (a.email && !(S.noAccounts || []).includes(a.email)) found(a); }, clear: () => { S.accounts = []; S.noAccounts = []; paint(); save(); } };
})();
function setShortcuts(l) { const g = $('#shortcuts'), at = new Map([...g.children].filter(c => c.s).map(c => [c.s, c.getBoundingClientRect()])); S.shortcuts = l; paintShortcuts(); save(); for (const c of g.children) { const a = c.s && at.get(c.s), b = c.getBoundingClientRect(); if (!c.s || !b.width) continue; if (!a) anim(c, [{ opacity: 0, scale: .7 }, { opacity: 1, scale: 1 }], 380, SPRING); else if (Math.hypot(a.left - b.left, a.top - b.top) > 1) anim(c, [{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px)` }, { transform: 'none' }], 420, SPRING); } }
function dropShortcut(s, el) { const was = [...S.shortcuts], i = was.indexOf(s); if (i < 0) return; const go = () => { setShortcuts(S.shortcuts.filter(x => x !== s)); $$('#shortcuts .chip')[Math.min(i, S.shortcuts.length)]?.focus({ preventScroll: true }); }; toast(`Removed ${s.title}`, { ic: 'trash-2', ms: 7000, action: ['Undo', () => { const l = [...S.shortcuts]; if (!l.includes(s)) l.splice(Math.min(i, l.length), 0, s); setShortcuts(l); }] }); if (el) { el.style.pointerEvents = 'none'; anim(el, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: .7 }], 150, 'ease-in').onfinish = go; } else go(); }
function paintShortcuts() {
  $('#music-b').hidden = S.shortcuts.some(Music.is); // one way into Music on this page is enough
  $('#shortcuts').replaceChildren(...S.shortcuts.map(s => { const w = h('div.chipw', {}, h('button.chip', { onclick: e => Music.is(s) && !MOD(e) ? Music.show() : choose({ url: s.url }, { newTab: MOD(e) }), onkeydown: e => { if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); dropShortcut(s, w); } }, oncontextmenu: async () => { const r = await glide.tabMenu([{ id: 'open', label: 'Open in New Tab' }, { id: 'x', label: 'Delete' }]); if (r === 'open') openTab(s.url, { how: 'background' }); if (r === 'x') dropShortcut(s, w); } }, fav(Music.is(s) ? Music.ICON : s.icon, s.title), s.title), h('button.chipx', { 'aria-label': `Delete ${s.title}`, 'data-tip': 'Delete', onclick: () => dropShortcut(s, w) }, icon('x'))); w.s = s; return w; }),
    h('button.chip', { 'aria-label': 'Add bookmark', 'data-tip': 'Add a bookmark', onclick: e => { const u = h('input.name', { placeholder: 'Address, like khanacademy.org', spellcheck: false, onkeydown: ev => { if (ev.key !== 'Enter') return; const url = asURL(u.value); if (!url) { anim(u, [0, -7, 6, -4, 0].map(x => ({ transform: `translateX(${x}px)` })), 300, 'linear'); return; } const b = hostOf(url).split('.'), nm = b.at(-2) || b[0]; S.shortcuts.push({ url, title: nm[0].toUpperCase() + nm.slice(1), icon: HIST.find(x => hostOf(x.u) === hostOf(url))?.i || '' }); hidePop(); paintShortcuts(); save(); } }); pop(e.currentTarget, u); u.focus(); } }, icon('plus')));
}
const TIPS = [['⌥⌘S', 'cuts out part of a page so you can draw on it'], ['⇧⌘F', 'starts a focus timer for homework'], ['Creamy, thocky, clicky', 'pick a keyboard sound in settings'], ['⌘J', 'opens the assistant. Tell it what you need'], ['/notes', 'in the assistant takes notes on whatever is playing'], ['Hold ⌥Space', 'and flick the mouse, then let go'], ['Close a page', 'and watch it break. Pick how in settings'], ['⇧ click', 'a link to peek at it without leaving the page'], ['⌘E', 'lays out all your tabs'], ['⇧⌘X', 'zaps anything annoying off a page for good'], ['Drag a tab', 'onto the page to split the view'], ['⌘L', 'also does maths, try 18*24'], ['Swipe the sidebar', 'with two fingers to change space'], ['⌘\\', 'hides the sidebar, touch the left edge to bring it back']];
if (PRIVATE) TIPS.splice(0, TIPS.length, ...TIPS.filter(t => !/assistant|timer/.test(t[1])), ['⇧⌘N', 'gets you out of incognito, back to your tabs']);
let tipI = Math.floor(Math.random() * TIPS.length); const tip = () => { const [a, b] = TIPS[tipI++ % TIPS.length], el = $('#tip'); el.replaceChildren(h('b', {}, KEYS(a)), ' ' + b); anim(el, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], 600); }; tip(); setInterval(() => { if (start.classList.contains('on') && !document.hidden) tip(); }, 9000);

/* ---------- commands from the menu and the main process ---------- */
const CMD = {
  'new-tab': newTab, 'skip-ad': () => Music.skipKey(), 'close-tab': () => { if (peek) closePeek(); else if (active()) closeTab(active()); }, reopen, address: () => $('#bar').hidden ? openBar() : closeBar(), overview: () => toggleOverview(), sidebar: () => toggleSide(), reload: () => reload(), 'hard-reload': () => reload(true), back: () => back(), forward: () => forward(), 'zoom-in': () => zoom(1), 'zoom-out': () => zoom(-1), 'zoom-reset': () => zoom(0),
  find: openFind, 'find-next': () => fnd.hidden ? openFind() : findGo(true, true), 'find-prev': () => fnd.hidden ? openFind() : findGo(false, true), reader, zap, dim, snap, snip: () => Snip.open(), focus: () => PRIVATE || Focus.setup(), timer: () => Timers.setup(), 'dot-settings': () => PRIVATE || prefs('Dot'), print: () => live(target()) && glide.print(target().wcId), 'copy-link': () => copyLink(), library: () => $('#library').hidden ? library('History') : hideCard('#library'), downloads: () => library('Downloads'), settings: () => prefs(), passwords: () => Vault.toggle(), 'next-tab': () => step(1), 'prev-tab': () => step(-1), bookmark, pin: () => pin(), split: splitCmd, assistant: () => Assist.toggle(), notes: () => PRIVATE || (Notes.mode === 'open' || Notes.mode === 'full' ? Notes.minimise() : Notes.mode === 'min' ? Notes.show() : Notes.open()), 'check-update': () => Update.ask(), 'new-space': () => PRIVATE || newSpace(), devtools: () => live(target()) && glide.devtools(target().wcId),
  'tab-n': n => { const l = space().tabs; activate(T.get(n === 9 ? l.at(-1) : l[n - 1])); }, 'space-n': n => S.spaces[n - 1] && goSpace(S.spaces[n - 1].id),
};
function fromMain(m) {
  if (!booted) return; const t = m.wcId && byWc(m.wcId);
  if (m.type === 'cmd') return CMD[m.name]?.(m.arg); if (m.type === 'dot') return Dot.took(m.info);
  if (m.type === 'song') return Music.song(m); if (m.type === 'account') return Accounts.found(m);
  if (m.type === 'open') { if (m.how === 'peek') return openPeek(m.url); if (m.how === 'split') { const n = openTab(m.url, { how: 'quiet', after: active() }); return splitWith(n); } if (t === peek && peek) return navigate(peek, m.url); if (Assist.cameFrom?.(t)) { const n = openTab(m.url, { how: Assist.away ? 'quiet' : m.how, after: t }); Assist.wentTo(n); return n; } return openTab(m.url, { how: m.how, after: t || null }); }
  if (m.type === 'assist') return Assist.on(m); if (m.type === 'notes') return Notes.on(m); if (m.type === 'timers') return Timers.on(m); if (m.type === 'assist-call') return Assist.call(m.name, m.args).then(r => glide.assist('reply', { id: m.id, r }));
  if (m.type === 'vault') return Vault.on(m); if (m.type === 'sync') return Sync.on(m.st); if (m.type === 'update') return Update.on(m); if (m.type === 'maximized') return document.body.classList.toggle('maxed', m.on);
  if (m.type === 'wheel') return Wheel.open(m.x, m.y); if (m.type === 'key') return Sound.key(m.code, m.up);
  if (m.type === 'load') return Smooth.load(m); if (m.type === 'cheats') return Cheats.heard(m); if (m.type === 'woke') { const w = [...T.values()].find(x => x.wcId === m.id); if (w?.nap === 'still') { w.nap = null; w.hard = 0; paintTab(w); } return; }
  if (m.type === 'blocked' && t) { t.blocked = m.count; if (t === target()) paintBar(); }
  if (m.type === 'search') openTab(searchURL(m.text), { after: t }); if (m.type === 'permission') ask(m); if (m.type === 'device-off') toast(`Your ${glide.win ? 'PC' : 'Mac'} is blocking the ${m.kind} for Glide`, { ic: m.kind === 'camera' ? 'video' : 'mic', ms: 12000, key: 'device', action: ['Open Settings', () => glide.deviceSettings(m.kind)] }); if (m.type === 'download') onDownload(m); if (m.type === 'fullscreen') document.body.classList.toggle('fs', m.on);
  if (m.type === 'popup-blocked') toast(`Pop-up blocked`, { ic: 'shield-check', action: ['Open', () => openTab(m.url)] });
}
glide.on(fromMain);
$('#b-side').onclick = () => toggleSide(); $('#b-back').onclick = () => back(); $('#b-fwd').onclick = () => forward(); $('#b-reload').onclick = () => reload(); $('#music-b').onclick = () => Music.show(); $('#addr-cheat').onclick = () => Cheats.toggle(); $('#timer-b').onclick = e => Timers.setup(e.currentTarget); if (PRIVATE) $('#timer-b').remove(); $('#addr-main').onclick = () => openBar(); $('#addr-light').onclick = () => Smooth.tell(target()); $('#addr-site').onclick = () => popEl.hidden ? sitePop() : hidePop(); $('#b-lib').onclick = () => $('#library').hidden ? library() : hideCard('#library'); $('#b-over').onclick = () => toggleOverview(); $('#b-set').onclick = () => prefs(); $('#incog-b').onclick = () => PRIVATE ? glide.leaveIncognito() : glide.privateWindow(); $('#world-b').onclick = e => pop(e.currentTarget, worldPicks(space()));
addEventListener('keydown', e => { if (e.key !== 'Escape' || e.defaultPrevented) return; if (!popEl.hidden) hidePop(); else if (!$('#library').hidden) hideCard('#library'); else if (!$('#prefs').hidden) hideCard('#prefs'); else if (zapping) stopZap(); else if (over) toggleOverview(false); else if (peek) closePeek(); });

/* ---------- updates: a pill at the top when one is ready ---------- */
const Update = (() => {
  const el = $('#update'); let st = { state: 'idle' }, asked = false, paintRow = () => {};
  const go = () => { if (st.state === 'manual') return glide.getUpdate(); $('span', el).textContent = 'Installing, Glide will reopen…'; el.classList.add('going'); saveNow(); setTimeout(() => glide.installUpdate(), 450); };
  function on(m) {
    const was = st.state; st = m; paintRow(); const show = m.state === 'ready' || m.state === 'manual';
    if (show) { el.replaceChildren(h('button', { onclick: go, 'data-tip': m.state === 'ready' ? 'Or just close Glide. It installs then too' : 'Opens the download page' }, icon('sparkles'), h('span', {}, 'New update released', h('small', {}, m.state === 'ready' ? `Click to restart with ${m.version}` : `Click to get ${m.version}`))));
      requestAnimationFrame(() => el.classList.add('on')); if (was !== m.state && S.collapsed) toast(`New update released: Glide ${m.version}`, { ic: 'sparkles', ms: 12000, action: ['Restart', go] }); } else el.classList.remove('on');
    if (asked && m.state !== 'checking') { asked = false; if (m.state === 'idle') toast('Glide is up to date', { ic: 'check' }); if (m.state === 'error') toast('Couldn’t check for updates', { ic: 'triangle-alert' }); if (m.state === 'downloading') toast(`Getting Glide ${m.version}`, { ic: 'download' }); }
  }
  const ask = () => { asked = true; glide.checkUpdate().then(on); };
  function row() {
    const s = h('small'), b = h('button.btn', { onclick: () => st.state === 'ready' || st.state === 'manual' ? go() : ask() });
    paintRow = () => { s.textContent = { checking: 'Checking for updates…', downloading: `Downloading ${st.version}, ${st.pct}%`, ready: `${st.version} is ready to install`, manual: `${st.version} is out. Move Glide to Applications so it can update itself.`, error: 'Couldn’t check for updates' }[st.state] || `Chromium ${INFO.chrome}`; b.textContent = st.state === 'ready' ? 'Update now' : st.state === 'manual' ? 'Get it' : 'Check for updates'; b.disabled = st.state === 'checking' || st.state === 'downloading'; };
    paintRow(); return h('div.line', {}, h('span', {}, `Glide ${INFO.version}`, s), b);
  }
  return { on, ask, row };
})();
if (WIN) { document.body.classList.add('win'); for (const b of $$('#wbtns button')) b.onclick = () => glide.winButton(b.dataset.w); }
