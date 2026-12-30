'use strict';
// Glide: main process. Owns windows, sessions, downloads, permissions, ad blocking and the menu.
const { app, BrowserWindow, ipcMain, Menu, session, shell, clipboard, nativeTheme, systemPreferences, webContents, screen, nativeImage, Notification, safeStorage, powerMonitor } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { FiltersEngine, Request } = require('@ghostery/adblocker');
const MAC = process.platform === 'darwin', WIN = process.platform === 'win32';

if (process.env.GLIDE_DATA) app.setPath('userData', process.env.GLIDE_DATA);
app.setName('Glide');
if (WIN) app.setAppUserModelId('local.glide.browser');
if (process.env.GLIDE_TEST && !app.isPackaged) process.on('uncaughtException', e => { console.log('THREW', e.stack); process.exit(1); });
if (process.env.GLIDE_TEST && !process.env.GLIDE_HEAR) for (const k of ['mute-audio', 'disable-audio-output']) app.commandLine.appendSwitch(k); // tests stay silent, and don't need speakers that are awake
// FedCM is the browser drawing Google's "Continue as …" pop-up itself. Electron says it can, but has nothing to draw it with, so sites that offer it showed nothing. Without it Google's script
// draws its own pop-up, as it does in Safari and Firefox. The second one is for tests: their windows cover each other, and Windows would stop drawing the lower one.
app.commandLine.appendSwitch('disable-features', ['FedCm', ...(process.env.GLIDE_TEST && WIN ? ['CalculateNativeWinOcclusion'] : [])].join());
if (process.env.GLIDE_TEST && !WIN) app.commandLine.appendSwitch('disable-backgrounding-occluded-windows'); // the same on a Mac, where a covered window stops drawing
if (process.env.GLIDE_TEST && !app.isPackaged) app.commandLine.appendSwitch('use-mock-keychain'); // tests never open somebody's real keychain
if (process.env.GLIDE_TEST && !app.isPackaged) app.commandLine.appendSwitch('use-fake-device-for-media-stream'); // and never touch a real microphone or camera
// Present as the Chromium version we really are, without app tokens that make sites serve broken pages.
const signIn = u => /^https:\/\/accounts\.(google|youtube)\.com\//.test(u || '');
const HONEST_UA = app.userAgentFallback.replace(/\sglide\/\S+/gi, ''); // still says Electron
require('./music-account').own.ua = HONEST_UA;
app.userAgentFallback = app.userAgentFallback.replace(/\s(glide|Electron)\/\S+/gi, '');

const clip = require('./clip'), hands = require('./hands');
const update = require('./update'), assistant = require('./assistant'), notes = require('./notes'), timers = require('./timers'), dot = require('./dot'), accounts = require('./accounts'), music = require('./music'), { Vault, generate, siteOf: placeOf } = require('./vault');
const smooth = require('./smooth'), games = require('./games'), cheats = require('./cheats');
const OFFICE = require('./office-look');
const { dress, siteOf } = require('./skins');
const MAIN_PARTITION = 'persist:glide';
const DATA = app.getPath('userData');
const F = n => path.join(DATA, n);
const readJSON = (n, d) => { try { return JSON.parse(fs.readFileSync(F(n), 'utf8')); } catch { return d; } };
const writeJSON = (n, v) => {
  try {
    fs.mkdirSync(DATA, { recursive: true });
    const tmp = F(n + '.tmp');
    fs.writeFileSync(tmp, JSON.stringify(v));
    fs.renameSync(tmp, F(n));
  } catch (e) { console.error('save failed', n, e.message); }
};

const shells = new Map();   // shell webContents id -> { win, partition, isPrivate }
const guests = new Map();   // guest webContents id -> shell webContents id
const lastInput = new Map();
const blockedCount = new Map();
let perms = readJSON('permissions.json', {});
let settings = { adblock: true, look: 'Glide', allowSites: [] };
let pendingUrls = [];

const isWeb = u => /^https?:/i.test(u);
const hostOf = u => { try { return new URL(u).host; } catch { return ''; } };
const shellFor = guestId => shells.get(guests.get(guestId));
const tell = (guestId, msg) => { const s = shellFor(guestId); if (s && !s.win.isDestroyed()) s.win.webContents.send('ev', { wcId: guestId, ...msg }); };

/* ---------- ad and tracker blocking ---------- */
let engine = null;
async function loadEngine() {
  const cache = F('adblock-engine.bin');
  try {
    const st = fs.statSync(cache);
    engine = FiltersEngine.deserialize(new Uint8Array(fs.readFileSync(cache)));
    if (Date.now() - st.mtimeMs < 3 * 864e5) return;
  } catch { /* no usable cache yet */ }
  try {
    engine = await FiltersEngine.fromPrebuiltAdsAndTracking(fetch);
    fs.mkdirSync(DATA, { recursive: true });
    fs.writeFileSync(cache, engine.serialize());
  } catch (e) { console.error('ad-block lists unavailable:', e.message); }
}
const adblockOn = pageUrl => engine && settings.adblock && !signIn(pageUrl) && !settings.allowSites.includes(hostOf(pageUrl));

const flushBlocked = (() => {
  let t = null; const dirty = new Set();
  return id => {
    dirty.add(id);
    t ??= setTimeout(() => { t = null; for (const d of dirty) tell(d, { type: 'blocked', count: blockedCount.get(d) || 0 }); dirty.clear(); }, 250);
  };
})();

/* ---------- sessions ---------- */
const AUTO_ALLOW = new Set(['fullscreen', 'clipboard-sanitized-write', 'mediaKeySystem', 'pointerLock', 'keyboardLock', 'storage-access', 'top-level-storage-access', 'window-management']);
const ASKABLE = new Set(['media', 'notifications', 'midi', 'clipboard-read', 'openExternal']);
const BAD_SCHEMES = /^(file|smb|afp|ssh|telnet|vnc|ftp|javascript|data|vbscript|shell|search-ms|search|x-apple[\w.-]*|ms-[\w.-]*|applescript|help):/i;
const pendingPerms = new Map(); let permSeq = 0;
const prepared = new Set();

function permKey(origin, permission, details) {
  let k = permission;
  if (permission === 'media') k += ':' + [...(details.mediaTypes || [])].sort().join('+');
  if (permission === 'openExternal') k += ':' + String(details.externalURL || '').split(':')[0].toLowerCase();
  return origin + '|' + k;
}

// What was answered before: true, false, or undefined when nobody has been asked. `once` holds the answers without Remember.
const once = new Map();
function said(origin, name, id, isPrivate) {
  if (once.get(id)?.has(origin + '|' + name)) return true; if (isPrivate) return undefined; const own = perms[origin + '|' + name]; if (own !== undefined || !/^media:(audio|video)$/.test(name)) return own;
  return perms[origin + '|media:audio+video']; // answered for both at the same time
}
const device = async kind => process.platform === 'darwin' ? systemPreferences.askForMediaAccess(kind).catch(() => false) : process.platform === 'win32' ? systemPreferences.getMediaAccessStatus(kind) !== 'denied' : true;

function prepareSession(partition, isPrivate) {
  const ses = session.fromPartition(partition);
  if (prepared.has(partition)) return ses;
  prepared.add(partition); ses.registerPreloadScript({ type: 'frame', filePath: path.join(__dirname, 'results.js') }); // Glide's search page, ready before guest.js needs it

  ses.webRequest.onBeforeRequest((d, done) => {
    const cb = d.webContentsId != null && /^wss?:/.test(d.url) ? r => { if (!r.cancel && !r.redirectURL) cheats.online(d.webContentsId, d.url); done(r); } : done; // a game with a live connection has other players in it: no cheats there
    if (d.resourceType === 'mainFrame' || !isWeb(d.url) && !/^wss?:/.test(d.url)) return cb({});
    const wc = d.webContentsId != null ? webContents.fromId(d.webContentsId) : null;
    const page = wc && !wc.isDestroyed() ? wc.getURL() : d.referrer;
    if (!adblockOn(page)) return cb({});
    try {
      const { match, redirect } = engine.match(Request.fromRawDetails({ requestId: String(d.id), url: d.url, type: d.resourceType, sourceUrl: page || d.referrer }));
      if (redirect || match) {
        if (d.webContentsId != null) { blockedCount.set(d.webContentsId, (blockedCount.get(d.webContentsId) || 0) + 1); flushBlocked(d.webContentsId); }
        return cb(redirect ? { redirectURL: redirect.dataUrl } : { cancel: true });
      }
    } catch { /* never break a page because a filter failed */ }
    cb({});
  });

  // Google turns away sign-ins from browsers that look like Chrome but aren't. Say what we really are there, and it lets people in.
  ses.webRequest.onBeforeSendHeaders((d, cb) => { const on = signIn(d.url), k = Object.keys(d.requestHeaders).find(x => /^user-agent$/i.test(x)); if (!on && !(k && /Electron\//.test(d.requestHeaders[k]))) return cb({}); if (k) delete d.requestHeaders[k]; d.requestHeaders['User-Agent'] = on ? HONEST_UA : app.userAgentFallback; cb({ requestHeaders: d.requestHeaders }); });

  ses.setPermissionRequestHandler((wc, permission, cb, details) => {
    if (AUTO_ALLOW.has(permission)) return cb(true);
    if (!ASKABLE.has(permission)) return cb(false);
    if (permission === 'openExternal' && (!details.externalURL || BAD_SCHEMES.test(details.externalURL))) return cb(false);
    let origin; try { origin = new URL(details.requestingUrl || wc.getURL()).origin; } catch { return cb(false); }
    const key = permKey(origin, permission, details), names = permission === 'media' && details.mediaTypes?.length ? details.mediaTypes.map(t => 'media:' + t) : [key.slice(origin.length + 1)], known = names.map(n => said(origin, n, wc.id, isPrivate));
    const yes = async () => { // the computer has its own switch for the microphone and the camera, and that one can say no too
      if (permission === 'media') for (const t of details.mediaTypes || []) { const kind = t === 'video' ? 'camera' : 'microphone'; if (!await device(kind)) { tell(wc.id, { type: 'device-off', kind }); return false; } }
      return true;
    };
    if (known.includes(false)) return cb(false); if (known.every(v => v === true)) return void yes().then(cb);
    const sh = shellFor(wc.id);
    if (!sh) return cb(false);
    const id = ++permSeq;
    pendingPerms.set(id, async (allow, remember) => {
      if (remember && !isPrivate) { perms[key] = allow; writeJSON('permissions.json', perms); }
      else if (allow) { if (!once.has(wc.id)) once.set(wc.id, new Set()); for (const n of names) once.get(wc.id).add(origin + '|' + n); } // good until this tab goes somewhere else
      cb(allow && await yes());
    });
    tell(wc.id, { type: 'permission', id, permission, origin, media: details.mediaTypes || [], external: details.externalURL || '' });
  });
  ses.setPermissionCheckHandler((wc, permission, origin, details) => {
    if (AUTO_ALLOW.has(permission)) return true;
    if (!ASKABLE.has(permission)) return false;
    const o = (origin || '').replace(/\/$/, ''), kinds = permission !== 'media' ? [permission] : /^(audio|video)$/.test(details?.mediaType) ? ['media:' + details.mediaType] : ['media:audio', 'media:video'];
    return kinds.some(k => said(o, k, wc?.id, isPrivate) === true);
  });

  ses.on('will-download', (_e, item, wc) => {
    const dir = process.env.GLIDE_DOWNLOADS || app.getPath('downloads');
    const { name, ext } = path.parse(path.basename(item.getFilename() || 'download'));
    let file = path.join(dir, name + ext);
    for (let i = 2; fs.existsSync(file); i++) file = path.join(dir, `${name} (${i})${ext}`);
    item.setSavePath(file);
    const id = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    downloads.set(id, { item, file });
    const send = state => {
      const msg = { type: 'download', id, name: path.basename(file), file, url: item.getURL(), got: item.getReceivedBytes(), total: item.getTotalBytes(), state };
      const sh = (wc && shellFor(wc.id)) || [...shells.values()].find(s => s.isPrivate === isPrivate);
      if (sh && !sh.win.isDestroyed()) sh.win.webContents.send('ev', msg);
    };
    send('active');
    item.on('updated', (_e2, st) => send(st === 'interrupted' ? 'paused' : 'active'));
    item.once('done', (_e2, st) => { send(st === 'completed' ? 'done' : st === 'cancelled' ? 'cancelled' : 'failed'); const d = downloads.get(id); if (d) d.item = null; });
  });
  return ses;
}
const downloads = new Map();

/* ---------- pages (webview guests) ---------- */
// Option+Space (Ctrl+Space on Windows) inside a page: hand the keyboard to our own window, which draws the flick wheel and notices when you let go.
function wheelKeys(wc, find) {
  wc.on('before-input-event', (e, i) => {
    if (i.type !== 'keyDown' || i.code !== 'Space' || i.meta || (MAC ? !i.alt || i.control : !i.control || i.alt)) return; const s = find(); if (!s || s.win.isDestroyed()) return;
    e.preventDefault(); if (i.isAutoRepeat) return; const p = screen.getCursorScreenPoint(), b = s.win.getContentBounds(); s.win.webContents.focus(); s.win.webContents.send('ev', { type: 'wheel', x: p.x - b.x, y: p.y - b.y });
  });
}

// Option+S (Alt+S on Windows) skips an ad in Music, from any tab and any window. Only while an ad is on: otherwise the page gets the key, as always.
function skipKey(wc) {
  wc.on('before-input-event', (e, i) => {
    if (i.type !== 'keyDown' || i.code !== 'KeyS' || !i.alt || i.meta || i.control || i.shift) return; const id = [...music.ads][0], s = shells.get(guests.get(id)); if (!s || s.win.isDestroyed()) return;
    e.preventDefault(); if (!i.isAutoRepeat) s.win.webContents.send('ev', { type: 'cmd', name: 'skip-ad' });
  });
}

// Keyboard sounds inside pages. Each key has its own sound, so our window hears which key it was, plays it and forgets it. In password boxes it only
// hears that some key was pressed. Nothing is stored or sent anywhere. Only while a text box is in use, so games and shortcuts stay quiet.
const SOUNDS_FOR = /^(Key|Digit|Numpad|Arrow|Shift)|^(Space|Enter|Backspace|Tab|CapsLock|Delete)$/;
const TEXTBOX = `(()=>{let a=document.activeElement;while(a?.shadowRoot?.activeElement)a=a.shadowRoot.activeElement;return a?.type==='password'?2:!!a&&(a.isContentEditable||a.tagName==='TEXTAREA'||a.tagName==='INPUT'&&!/^(range|checkbox|radio|button|submit|file|color)$/.test(a.type)||document.designMode==='on'||a.getAttribute?.('role')==='textbox')})()`;
const updated = process.argv.includes('--updated');
const dressers = new Map(), dressAll = () => { for (const f of dressers.values()) f(); }; nativeTheme.on('updated', dressAll);
function keySounds(wc, find) {
  // Looked up on every press, never remembered, so moving into a password box counts from its first key. No answer in time: some key, unnamed.
  let typing = false; const downs = new Map(), where = () => new Promise(done => { setTimeout(() => done(typing && 2), 60); (wc.focusedFrame || wc.mainFrame).executeJavaScript(TEXTBOX).then(y => { typing = !!y; done(y); }, () => done(typing && 2)); });
  wc.on('before-input-event', async (_e, i) => {
    if (hands.replaying) return; if (!settings.keys || i.isAutoRepeat || i.meta || i.control || !/^key(Down|Up)$/.test(i.type)) return; if (!SOUNDS_FOR.test(i.code) && i.key?.length !== 1) return;
    const up = i.type === 'keyUp'; let y; if (up) { y = await downs.get(i.code); downs.delete(i.code); } else { const w = where(); downs.set(i.code, w); y = await w; } // letting go follows what the press was
    const s = y && find(); if (s && !s.win.isDestroyed()) s.win.webContents.send('ev', { type: 'key', code: y === 2 ? '' : i.code, up });
  });
}

function wirePage(wc, shellId) {
  wc.on('enter-html-full-screen', () => { wc.filled = true; }); wc.on('leave-html-full-screen', () => { wc.filled = false; });
  wc.on('before-input-event', (e, i) => { hands.key(wc, e, i); }); // first of all: is it the person's key, or the assistant's?
  const songs = music.isPlayer(wc); if (!songs && !shells.get(shellId)?.isPrivate) accounts.watch(wc, a => tell(wc.id, { type: 'account', ...a }));
  // What the page's own scripts see. Changing it while something loads makes Chromium load the page before it again, which threw away the step from Google's
  // account picker back to the site. So it waits for a quiet moment. The requests themselves always say the right thing, see onBeforeSendHeaders.
  const honest = () => { if (wc.isDestroyed() || wc.isLoading()) return; const on = signIn(wc.getURL()); if (on !== !!wc.honestUA) { wc.honestUA = on; wc.setUserAgent(on ? HONEST_UA : app.userAgentFallback); } };
  wc.on('did-stop-loading', honest); wc.on('will-navigate', e => { if (!wc.isLoading() && signIn(e.url) && !wc.honestUA) { wc.honestUA = true; wc.setUserAgent(HONEST_UA); } });
  wheelKeys(wc, () => shells.get(shellId)); skipKey(wc);
  keySounds(wc, () => shells.get(shellId)); dressers.set(wc.id, dress(wc, () => ({ look: settings.look, dark: nativeTheme.shouldUseDarkColors || !!shells.get(shellId)?.isPrivate }))); if (shells.get(shellId)?.isPrivate) night(wc);
  guests.set(wc.id, shellId); games.meet(wc, shellId); cheats.meet(wc); cheats.shortcut(wc, () => settings.cheats, () => tell(wc.id, { type: 'cheats', id: wc.id, press: true }));
  lastInput.set(wc.id, 0);
  const id = wc.id;
  wc.on('input-event', (_e, input) => { if (/mouseDown|mouseUp|rawKeyDown|keyDown|gestureTap/i.test(input.type)) lastInput.set(id, Date.now()); });
  wc.on('before-input-event', (_e, i) => { if (i.type === 'keyDown' && (i.key?.length === 1 || i.key === 'Backspace')) typed.add(id); });
  wc.on('will-prevent-unload', e => e.preventDefault());
  wc.on('destroyed', () => { once.delete(id); dressers.delete(id); typed.delete(id); entered.delete(id); names.delete(id); guests.delete(id); lastInput.delete(id); blockedCount.delete(id); });
  wc.on('did-start-navigation', d => { if (d.isMainFrame && !d.isSameDocument) { try { const o = new URL(d.url).origin + '|'; for (const k of once.get(id) || []) if (!k.startsWith(o)) once.get(id).delete(k); } catch { once.delete(id); } typed.delete(id); blockedCount.set(id, 0); flushBlocked(id); } });
  wc.on('will-navigate', (e) => { if (/^(file|javascript):/i.test(e.url)) e.preventDefault(); });
  let ms = 0; const office = () => { clearTimeout(ms); ms = setTimeout(() => { officeAll(wc); setTimeout(() => officeAll(wc), 2500); }, 200); }; wc.on('did-frame-navigate', (_e, _u, _c, _s, main) => { if (!main) office(); }); wc.on('did-frame-finish-load', (_e, main) => { if (!main) office(); });
  wc.on('dom-ready', () => {
    const url = wc.getURL();
    if (songs || !isWeb(url) || !adblockOn(url)) return;
    try {
      const r = Request.fromRawDetails({ url, type: 'mainFrame' });
      const { styles } = engine.getCosmeticsFilters({ url, hostname: r.hostname, domain: r.domain || '' });
      if (styles) wc.insertCSS(styles, { cssOrigin: 'user' }).catch(() => {});
    } catch { /* cosmetic only */ }
  });
  wc.setWindowOpenHandler(({ url, disposition, features }) => {
    if (!isWeb(url) && url !== 'about:blank' && url !== '') return { action: 'deny' };
    if (Date.now() - (lastInput.get(id) || 0) > 5000) { tell(id, { type: 'popup-blocked', url }); return { action: 'deny' }; }
    if (disposition === 'new-window' && features || url === 'about:blank' || url === '') {
      // A true popup (sign-in windows need window.opener to work).
      return { action: 'allow', overrideBrowserWindowOptions: { width: 520, height: 680, titleBarStyle: 'default', autoHideMenuBar: true, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, webviewTag: false } } };
    }
    const how = disposition === 'background-tab' ? 'background' : disposition === 'new-window' ? 'peek' : 'foreground';
    tell(id, { type: 'open', url, how });
    return { action: 'deny' };
  });
  wc.on('did-create-window', child => wirePage(child.webContents, shellId));
  wc.on('context-menu', (_e, p) => pageMenu(wc, p));
}

function pageMenu(wc, p) {
  const id = wc.id, open = (url, how) => tell(id, { type: 'open', url, how }), items = [];
  const sep = () => { if (items.length && items.at(-1).type !== 'separator') items.push({ type: 'separator' }); };
  if (isWeb(p.linkURL)) {
    items.push({ label: 'Open Link in New Tab', click: () => open(p.linkURL, 'background') },
      { label: 'Peek at Link', click: () => open(p.linkURL, 'peek') },
      { label: 'Open Link in Split View', click: () => open(p.linkURL, 'split') },
      { label: 'Open Link in Incognito Window', click: () => createWindow({ isPrivate: true, url: p.linkURL }) },
      { label: 'Copy Link', click: () => clipboard.writeText(p.linkURL) }); sep();
  }
  if (p.mediaType === 'image' && p.srcURL) {
    items.push({ label: 'Open Image in New Tab', enabled: isWeb(p.srcURL), click: () => open(p.srcURL, 'background') },
      { label: 'Save Image', click: () => wc.downloadURL(p.srcURL) },
      { label: 'Copy Image', click: () => wc.copyImageAt(p.x, p.y) }); sep();
  }
  if (p.misspelledWord) { for (const s of p.dictionarySuggestions.slice(0, 5)) items.push({ label: s, click: () => wc.replaceMisspelling(s) }); sep(); }
  if (p.isEditable) items.push({ label: 'Cut', enabled: p.editFlags.canCut, click: () => wc.cut() }, { label: 'Copy', enabled: p.editFlags.canCopy, click: () => wc.copy() }, { label: 'Paste', enabled: p.editFlags.canPaste, click: () => wc.paste() }, { label: 'Select All', click: () => wc.selectAll() });
  else if (p.selectionText.trim()) {
    const t = p.selectionText.trim(), short = t.length > 28 ? t.slice(0, 28) + '…' : t;
    items.push({ label: 'Copy', click: () => wc.copy() }, { label: `Search for “${short}”`, click: () => tell(id, { type: 'search', text: t.slice(0, 400) }) });
  }
  sep();
  if (!isWeb(p.linkURL) && !p.isEditable) {
    const h = wc.navigationHistory;
    items.push({ label: 'Back', enabled: h.canGoBack(), click: () => h.goBack() }, { label: 'Forward', enabled: h.canGoForward(), click: () => h.goForward() }, { label: 'Reload', click: () => wc.reload() }, { type: 'separator' },
      { label: 'Zap Something on This Page', click: () => tell(id, { type: 'cmd', name: 'zap' }) }, { label: 'Reader View', click: () => tell(id, { type: 'cmd', name: 'reader' }) }); sep();
  }
  items.push({ label: 'Inspect', click: () => wc.inspectElement(p.x, p.y) });
  const sh = shellFor(id);
  Menu.buildFromTemplate(items).popup({ window: sh?.win });
}

/* ---------- windows ---------- */
let privSeq = 0, quitting = false, returning = false; app.on('before-quit', () => { quitting = true; });
// Going incognito leaves the normal window as it is, right behind. Once the last incognito window is gone it comes back to the front with all its tabs, or opens again if it was closed.
const isPriv = w => [...shells.values()].some(s => s.isPrivate && s.win === w), leaveIncognito = () => { for (const s of [...shells.values()]) if (s.isPrivate && !s.win.isDestroyed()) s.win.close(); };
function comeBack() { // a moment later, so that it never opens anything while Glide or the computer is closing down
  if (returning) return; returning = true; setTimeout(() => { returning = false; back(); }, 60);
}
function back() {
  if (quitting || [...shells.values()].some(s => s.isPrivate)) return; const m = mainShell(); if (!m) return void createWindow(); if (process.env.GLIDE_TEST) return m.win.showInactive();
  if (m.win.isMinimized()) m.win.restore(); m.win.show(); m.win.focus();
}
// An incognito window is always dark, whatever Glide or the computer is set to: its own window, the sites in it and the parts of a site that come from elsewhere.
const NIGHT = { features: [{ name: 'prefers-color-scheme', value: 'dark' }] };
function night(wc) {
  const dbg = wc.debugger, on = id => { dbg.sendCommand('Emulation.setEmulatedMedia', NIGHT, id).catch(() => {}); dbg.sendCommand('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true }, id).catch(() => {}); };
  const go = () => { if (wc.isDestroyed()) return; try { if (!dbg.isAttached()) dbg.attach('1.3'); on(); } catch (e) { console.error('night', e.message); } };
  dbg.on('message', (_e, m, p) => { if (m === 'Target.attachedToTarget') on(p.sessionId); }); dbg.on('detach', () => setTimeout(go, 300)); go();
}
function createWindow({ isPrivate = false, url = '' } = {}) {
  const partition = isPrivate ? `glide-private-${++privSeq}` : MAIN_PARTITION;
  prepareSession(partition, isPrivate);
  quitting = false; const over = isPrivate && mainShell()?.win, b = over ? { ...over.getNormalBounds(), max: over.isMaximized() } : readJSON('window.json', { width: 1320, height: 860 }); // incognito opens right on top of the normal window
  const test = !!process.env.GLIDE_TEST && !process.env.GLIDE_WINDOW;
  const win = new BrowserWindow({
    width: b.width, height: b.height, ...(isPrivate && !over || test ? {} : { x: b.x, y: b.y }), minWidth: 720, minHeight: 480,
    title: isPrivate ? 'Incognito' : 'Glide', show: false, acceptFirstMouse: true, // a click counts right away, also when another app was in front
    ...(MAC && isPrivate ? { titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 17, y: 18 }, backgroundColor: '#17151c' } : MAC ? { titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 17, y: 18 }, vibrancy: 'under-window', visualEffectState: 'followWindow', backgroundColor: '#00000000' }
      : { titleBarStyle: 'hidden', backgroundColor: isPrivate ? '#17151c' : nativeTheme.shouldUseDarkColors ? '#1b2a36' : '#e4edf5' }), // Windows: our own buttons in the sidebar
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, disableHtmlFullscreenWindowResize: true, webviewTag: true, spellcheck: false, additionalArguments: [`--glide-partition=${partition}`, `--glide-private=${isPrivate ? 1 : 0}`, `--glide-test=${process.env.GLIDE_TEST ? 1 : 0}`] },
  });
  const wc = win.webContents, wid = wc.id; if (!isPrivate) wc.on('before-input-event', (e, i) => { hands.key(wc, e, i); });
  shells.set(wid, { win, partition, isPrivate, urls: isWeb(url) ? [url] : [] }); if (isPrivate) night(wc);
  if (!MAC) { win.setMenuBarVisibility(false); for (const [n, on] of [['maximize', true], ['unmaximize', false]]) win.on(n, () => wc.send('ev', { type: 'maximized', on })); }
  if (b.max && !test) win.maximize();
  win.once('ready-to-show', () => { if (test) return win.showInactive(); win.show(); if (updated) { app.focus({ steal: true }); win.moveTop(); win.focus(); } if (b.full && !isPrivate) win.setFullScreen(true); }); // macOS opens an updated app behind the others otherwise

  skipKey(wc);
  const kinds = []; // music pages come in two kinds, a song's tab or the little player; they attach in the order they were asked for
  wc.on('will-attach-webview', (e, prefs, params) => {
    const song = params.partition === music.partition(isPrivate) && music.isWatch(params.src); if (song) music.sessionFor(isPrivate);
    if (params.partition === music.partition(isPrivate) && !song) { if (!music.attach(prefs, params, isPrivate)) e.preventDefault(); else kinds.push(false); return; } // the music player, see music.js
    // Pages never get Node, our preload bridge, or a session we did not choose.
    for (const k of Object.keys(prefs)) if (/^node/i.test(k)) delete prefs[k];
    Object.assign(prefs, { preload: path.join(__dirname, 'guest.js'), nodeIntegration: false, nodeIntegrationInSubFrames: false, contextIsolation: true, sandbox: true, webSecurity: true, webviewTag: false, plugins: true, ...(test && !process.env.CI ? { disableHtmlFullscreenWindowResize: true } : {}) }); // a test never fills the screen of somebody who is using it
    if (song) kinds.push(true), Object.assign(prefs, { autoplayPolicy: 'no-user-gesture-required', backgroundThrottling: false });
    else if (params.partition !== partition || !(isWeb(params.src) || params.src === 'about:blank')) e.preventDefault();
  });
  wc.on('did-attach-webview', (_e, guest) => {
    if (!music.isPlayer(guest)) return wirePage(guest, wid);
    if (!kinds.shift()) return music.wire(guest, url => wc.send('ev', { type: 'open', url, how: 'foreground' }));
    wirePage(guest, wid); music.follow(guest, m => { if (!win.isDestroyed()) wc.send('ev', m); });
  });
  wc.on('will-navigate', e => e.preventDefault());
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));

  if (WIN) for (const n of ['query-session-end', 'session-end']) win.on(n, () => { quitting = true; }); // Windows is shutting down
  let t; const saveBounds = () => { if (isPrivate || test) return; clearTimeout(t); t = setTimeout(() => { if (!win.isDestroyed() && !win.isFullScreen() && !quitting && !win.parting) writeJSON('window.json', { ...win.getNormalBounds(), max: win.isMaximized(), full: false }); }, 400); };
  // Full screen comes back after a restart or an update too. Not when only a video filled the screen, and closing down isn't leaving it.
  const saveFull = full => { if (full === true) return void setTimeout(saveFull, 600, 'yes'); /* a page says it filled the screen a moment later */ if (full && !win.isDestroyed() && !win.isFullScreen()) return; if (isPrivate || test || quitting || win.parting || win.isDestroyed()) return; if (full && pagesOf(wid).some(p => p.filled)) return; writeJSON('window.json', { ...readJSON('window.json', b), full: !!full }); };
  for (const [n, on] of [['focus', true], ['blur', false]]) win.on(n, () => { if (!wc.isDestroyed()) wc.send('ev', { type: 'front', on }); }); // the window itself knows whether it is in front, also while you are clicking around in a website
  win.on('resize', saveBounds); win.on('move', saveBounds);
  win.on('enter-full-screen', () => { saveFull(true); wc.send('ev', { type: 'fullscreen', on: true }); });
  win.on('leave-full-screen', () => { saveFull(false); wc.send('ev', { type: 'fullscreen', on: false }); });
  win.on('close', e => { // the same for one window; when Glide quits, that has been taken care of already
    if (win.parted || parted) return; const l = pagesOf(wid); if (!l.length) return; e.preventDefault(); if (win.parting) return; win.parting = true;
    lastWords(l).then(() => { win.parted = true; if (!win.isDestroyed()) win.close(); });
  });
  win.on('closed', () => { shells.delete(wid); smooth.gone(wid); games.gone(wid); if (!shells.size) { music.shut(); if (dot.up) setImmediate(lastGone); /* Dot's own little window doesn't count */ } if (isPrivate) { for (const p of [partition, music.partition(true)]) session.fromPartition(p).clearStorageData().catch(() => {}); comeBack(); } });
  win.loadFile(path.join(__dirname, '../ui/index.html'));
  return win;
}

const urlIn = argv => argv.slice(1).find(isWeb); // Windows hands links over as an argument
const openExternalUrl = url => {
  if (!isWeb(url)) return;
  const s = [...shells.values()].find(x => !x.isPrivate);
  if (s) { s.win.show(); s.win.webContents.send('ev', { type: 'open', url, how: 'foreground' }); } else { pendingUrls.push(url); if (app.isReady()) createWindow(); }
};

/* ---------- ipc: only our own UI may call these ---------- */
const handle = (name, fn) => ipcMain.handle(name, (e, ...a) => {
  const s = shells.get(e.sender.id);
  if (!s || e.senderFrame !== e.sender.mainFrame) throw new Error('not allowed');
  return fn(s, ...a);
});
const pageOf = (s, id) => { const wc = Number.isInteger(id) && id === (id | 0) ? webContents.fromId(id) : null; return wc && guests.get(id) === s.win.webContents.id ? wc : null; }, guestOf = (s, id) => { const wc = pageOf(s, id); if (wc) smooth.wake(wc); return wc; }; // a page that was paused goes on as soon as Glide or the assistant needs it

// Pictures and sounds that come with Glide. The window can't fetch files itself, so it asks for them by name.
handle('media', (_s, n) => /^(rose\/)?[a-z0-9-]+\.(jpg|webp|wav|flac|json)$/.test(n) ? fs.promises.readFile(path.join(__dirname, '../ui/media', n)) : null);
handle('load', s => {
  const urls = s.isPrivate ? s.urls.splice(0) : pendingUrls.splice(0), { name: _n, ...prefs } = (s.isPrivate && readJSON('state.json', null)?.settings) || {}; // incognito follows your settings, but knows nothing else
  return { state: s.isPrivate ? null : readJSON('state.json', null), prefs, history: s.isPrivate ? [] : readJSON('history.json', []), user: os.userInfo().username, urls, version: app.getVersion(), chrome: process.versions.chrome };
});
handle('save', (s, state) => { if (!s.isPrivate) writeJSON('state.json', state); });
handle('saveHistory', (s, h) => { if (!s.isPrivate) writeJSON('history.json', h); });
handle('settings', (s, v) => {
  settings.adblock = !!v.adblock; settings.name = String(v.name || '').slice(0, 60); settings.keys = !!v.keys; settings.cheats = cheats.conf(v.cheats); const was = settings.look; settings.look = ['Original', 'Brave'].includes(v.look) ? v.look : 'Glide'; if (was !== settings.look) { dressAll(); glassAll(); } settings.allowSites = Array.isArray(v.allowSites) ? v.allowSites : [];
  if (!s.isPrivate && ['system', 'light', 'dark'].includes(v.theme)) nativeTheme.themeSource = v.theme;
});
// The theme showing through pages: which pages, and how. Pages ask as they start, so there is no flash of the old look.
require('./page').look = () => [...shells.values()].some(s => s.skin?.pepper && !s.isPrivate) ? 'pepper' : '';
let picked = null; const flowers = () => { if (!picked) try { picked = Object.fromEntries(['corner', 'vine', 'rose'].map(n => [n, 'data:image/webp;base64,' + fs.readFileSync(path.join(__dirname, `../ui/media/pepper-${n}.webp`)).toString('base64')])); } catch { picked = {}; } return picked.rose ? picked : null; }; // Pepper mode's roses, for Glide's search page
const glassInfo = (wc, url) => {
  const s = shellFor(wc.id), k = s?.skin; if (!k) return null; const site = siteOf(url); if (site) return settings.look === 'Glide' ? { mode: 'search', site, dark: k.dark, h: k.h, c: k.c, calm: k.calm, ask: !s.isPrivate, flowers: k.pepper ? flowers() : null } : null;
  if (!k.bg) return null; let u; try { u = new URL(url); } catch { return null; } const ms = isOffice(u); if (ms && k.office && !signIn(url) && !k.off.includes(u.host)) return { mode: 'web', panels: k.panels, calm: k.calm, office: true }; return !/^https?:$/.test(u.protocol) || ms || WORK.test(u.hostname) && !lobby(u) || signIn(url) || k.off.includes(u.host) ? null : { mode: 'web', panels: k.panels, calm: k.calm };
};
// Editors are left alone, but the rest of those sites, like their home page and lists of files, is an ordinary website
const EDITS = { 'canva.com': /^\/design\//, 'figma.com': /^\/(design|file|board|proto|slides|make|buzz|site)\//, 'scratch.mit.edu': /editor/, 'docs.google.com': /\/d\/|\/create|\/copy/, 'desmos.com': /calculator|geometry|3d|scientific|fourfunction|matrix/ }, lobby = u => { const k = Object.keys(EDITS).find(h => u.hostname === h || u.hostname.endsWith('.' + h)); return !!k && !EDITS[k].test(u.pathname); };
const isOffice = u => /^https?:$/.test(u.protocol) && (OFFICE.MS.test(u.hostname) || !!process.env.GLIDE_TEST && !app.isPackaged && /^\/doc-(word|viewing)/.test(u.pathname));
// Word, Excel, PowerPoint and OneNote keep their editor in frames of their own. Those are told here, and again whenever one of them loads.
const officeAll = async wc => {
  if (!wc || wc.isDestroyed()) return; const v = glassInfo(wc, wc.getURL()), on = !!v?.office; if (!on && !wc.glideOffice) return; wc.glideOffice = on; let base = null;
  for (const f of wc.mainFrame.framesInSubtree) { if (f === wc.mainFrame) continue; try { if (!isOffice(new URL(f.url))) continue; base = await f.executeJavaScript(OFFICE.look(on ? { paper: v.panels >= 95 ? .95 : v.panels >= 75 ? .88 : .76 } : null)) || base; } catch { /* gone, or still empty */ } }
  if (!wc.isDestroyed()) wc.send('glass-inner', on ? base : null);
};
const glassAll = s => { for (const [id, sid] of guests) if (!s || sid === s.win.webContents.id) { const wc = webContents.fromId(id); wc?.send('glass'); officeAll(wc); } };
ipcMain.on('glass', (e, url) => { e.returnValue = guests.has(e.sender.id) && e.senderFrame === e.sender.mainFrame ? glassInfo(e.sender, String(url)) : null; });
ipcMain.on('glass-base', (e, c) => { if (guests.has(e.sender.id) && e.senderFrame === e.sender.mainFrame) e.sender.glassBase = Array.isArray(c) && c.length === 3 && c.every(v => v >= 0 && v <= 255) ? c : null; });
handle('skin', (s, v) => { s.skin = { dark: !!v.dark, h: +v.h || 0, c: v.c === undefined ? 1 : +v.c || 0, calm: !!v.calm, bg: !!v.bg, office: v.office !== false, panels: Math.max(20, Math.min(100, +v.panels || 80)), off: Array.isArray(v.off) ? v.off.map(String) : [], pepper: v.pepper === true }; glassAll(s); });
// A picture of a see-through page has holes in it. Fill them with the page's colour, so its words stay readable.
const picture = async (wc, r) => {
  const i = r ? await wc.capturePage(r) : await wc.capturePage(), c = wc.glassBase; if (!c || i.isEmpty()) return i; const { width, height } = i.getSize(), k = Math.max(1, ...i.getScaleFactors()), b = i.toBitmap({ scaleFactor: k }), w = Math.round(width * k); if (b.length < w * 4) return i;
  for (let o = 0; o < b.length; o += 4) { const a = 255 - b[o + 3]; if (a) { b[o] += c[2] * a / 255; b[o + 1] += c[1] * a / 255; b[o + 2] += c[0] * a / 255; b[o + 3] = 255; } } return nativeImage.createFromBitmap(b, { width: w, height: b.length / 4 / w, scaleFactor: k });
};
handle('suggest', async (s, q) => {
  if (s.isPrivate) return [];
  try {
    const r = await fetch('https://duckduckgo.com/ac/?type=list&q=' + encodeURIComponent(q), { signal: AbortSignal.timeout(1500) });
    const j = await r.json(); return Array.isArray(j[1]) ? j[1].slice(0, 6).map(String) : [];
  } catch { return []; }
});
handle('capture', async (s, id, width = 640) => {
  const wc = guestOf(s, id); if (!wc) return null;
  try { const img = await picture(wc); return img.isEmpty() ? null : 'data:image/jpeg;base64,' + img.resize({ width, quality: 'good' }).toJPEG(78).toString('base64'); } catch { return null; }
});
// Three representative colours (top left, bottom left, right) so the window can match the page.
handle('colours', async (s, id, r) => {
  const wc = guestOf(s, id); if (!wc) return null;
  const video = Array.isArray(r) && r.every(Number.isFinite) && r[2] > 40 && r[3] > 40;
  const img = await picture(wc, video && { x: Math.round(r[0]), y: Math.round(r[1]), width: Math.round(r[2]), height: Math.round(r[3]) }).catch(() => null); if (!img || img.isEmpty()) return null;
  const small = img.resize({ width: 24, height: 15, quality: 'good' }), { width: w, height: hh } = small.getSize(), b = small.toBitmap(), sums = [0, 1, 2].map(() => [0, 0, 0, 0]); let vivid = 0;
  for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 4, c = [b[o + 2], b[o + 1], b[o]], ch = Math.max(...c) - Math.min(...c), k = 1 + ch * ch / 60, z = sums[x > w * .6 ? 2 : y < hh / 2 ? 0 : 1];
    vivid += ch; for (let i = 0; i < 3; i++) z[i] += c[i] * k; z[3] += k;
  }
  if (vivid / (w * hh) < (video ? 5 : 20)) return null; // plain grey or white page: keep the space's own colour
  return sums.map(z => [0, 1, 2].map(i => Math.round(z[i] / z[3] / 6) * 6));
});
const copyPicture = img => clip.picture(img);
handle('snap', async (s, id) => {
  const wc = guestOf(s, id); if (!wc) return null;
  const img = await picture(wc); if (img.isEmpty()) return null;
  const d = new Date(), p = n => String(n).padStart(2, '0');
  const file = path.join(process.env.GLIDE_DOWNLOADS || app.getPath('downloads'), `Glide ${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} at ${p(d.getHours())}.${p(d.getMinutes())}.${p(d.getSeconds())}.png`);
  fs.writeFileSync(file, img.toPNG()); await copyPicture(img);
  return { file, thumb: 'data:image/jpeg;base64,' + img.resize({ width: 480 }).toJPEG(80).toString('base64') };
});
// Is somebody in the middle of something here? Then the page is never closed to save memory, because it would lose their place.
const typed = new Set(), WORK = /(^|\.)(onenote\.com|office\.com|officeapps\.live\.com|onedrive\.live\.com|cloud\.microsoft|sharepoint\.com|docs\.google\.com|notion\.so|canva\.com|figma\.com|overleaf\.com|scratch\.mit\.edu|desmos\.com)$/;
const MIDDLE = `!!window.onbeforeunload||document.designMode==='on'||!!document.querySelector('[contenteditable=""],[contenteditable=true],[contenteditable=plaintext-only]')||[...document.querySelectorAll('input,textarea')].some(x=>/^(checkbox|radio)$/.test(x.type)?x.checked!==x.defaultChecked:!/^(hidden|submit|button|image|reset)$/.test(x.type)&&x.value!==x.defaultValue)`;
handle('busy', async (s, id) => {
  const wc = guestOf(s, id); if (!wc) return false; if (typed.has(id)) return true;
  const all = wc.mainFrame.framesInSubtree; if (all.some(f => { try { return WORK.test(new URL(f.url).hostname); } catch { return false; } })) return true;
  return Promise.race([Promise.all(all.map(f => f.executeJavaScript(MIDDLE).catch(() => false))).then(l => l.some(Boolean)), new Promise(r => setTimeout(r, 1500, true))]); // no answer: better safe
});
// Snip: the page as it looks now, and keeping what was cut out of it.
handle('grab', async (s, id) => { const wc = guestOf(s, id); if (!wc) return null; const i = await picture(wc); return i.isEmpty() ? null : i.toDataURL(); });
handle('keep', async (s, data, save) => {
  const img = nativeImage.createFromDataURL(String(data)); if (img.isEmpty()) return null; await copyPicture(img); let file = '';
  if (save) { const d = new Date(), p = n => String(n).padStart(2, '0'); file = path.join(process.env.GLIDE_DOWNLOADS || app.getPath('downloads'), `Glide snip ${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} at ${p(d.getHours())}.${p(d.getMinutes())}.${p(d.getSeconds())}.png`); fs.writeFileSync(file, img.toPNG()); }
  return { file, thumb: 'data:image/jpeg;base64,' + img.resize({ width: 360 }).toJPEG(82).toString('base64') };
});
handle('notify', (s, title, body) => { if (!process.env.GLIDE_TEST && !s.win.isFocused() && Notification.isSupported()) new Notification({ title: String(title).slice(0, 120), body: String(body).slice(0, 200), silent: true }).show(); });
handle('mem', (s, id) => {
  const wc = pageOf(s, id); if (!wc) return 0;
  const m = app.getAppMetrics().find(x => x.pid === wc.getOSProcessId());
  return m ? Math.round(m.memory.workingSetSize / 1024) : 0;
});
// the auto optimizer, see smooth.js
smooth.start({ tell: (id, m) => { const w = shells.get(id)?.win; if (w && !w.isDestroyed()) w.webContents.send('ev', m); }, shellOf: id => guests.get(id), pages: () => [...guests.keys()].map(id => webContents.fromId(id)).filter(wc => wc && !wc.isDestroyed()),
  trusted: wc => { try { const o = new URL(wc.getURL()).origin; return Object.keys(perms).some(k => perms[k] && k.startsWith(o + '|') && /notifications|media/.test(k)); } catch { return true; } } });
handle('smooth', (s, op, a, b) => { const wc = ['freeze', 'wake', 'game', 'px'].includes(op) ? pageOf(s, a) : null; if (op === 'known') return games.learn(s.win.webContents.id, a); if (op === 'game' || op === 'px') return wc && !smooth.still.has(wc.id) ? op === 'game' ? games.look(wc) : games.px(wc, +b || 0) : null; return op === 'watch' ? smooth.watch(s.win.webContents.id, +a || 0) : op === 'tight' ? smooth.tight() : op === 'freeze' ? wc && smooth.freeze(wc) : op === 'wake' ? smooth.wake(wc, true) : null; });
cheats.start((id, m) => { const w = shells.get(guests.get(id))?.win; if (w && !w.isDestroyed()) w.webContents.send('ev', m); });
handle('cheats', (s, op, id, a, b, c) => { if (op === 'front') return s.win.webContents.executeJavaScript(`document.documentElement.requestFullscreen().then(()=>true,()=>false)`, true); /* only right after a page filled the screen itself */ const wc = pageOf(s, id), f = Object.hasOwn(cheats.ops, op) && cheats.ops[op]; return wc && f && !music.isPlayer(wc) && /^https?:/.test(wc.getURL()) ? f(wc, a, b, c) : null; });
handle('permission', (_s, id, allow, remember) => { const f = pendingPerms.get(id); pendingPerms.delete(id); f?.(!!allow, !!remember); });
handle('sitePerms', (_s, origin, id) => [...Object.keys(perms).filter(k => k.startsWith(origin + '|')).map(k => ({ key: k, name: k.split('|')[1], allow: perms[k] })), ...[...once.get(id) || []].filter(k => k.startsWith(origin + '|') && !(k in perms)).map(k => ({ key: k, name: k.split('|')[1], allow: true, now: true }))]);
handle('forgetPerm', (_s, key, id) => { once.get(id)?.delete(key); if (key in perms) { delete perms[key]; writeJSON('permissions.json', perms); } });
handle('deviceSettings', (_s, kind) => { const cam = kind === 'camera'; if (process.platform === 'darwin') shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_' + (cam ? 'Camera' : 'Microphone')); if (process.platform === 'win32') shell.openExternal('ms-settings:privacy-' + (cam ? 'webcam' : 'microphone')); });
// Electron only knows yes and no, so a page that looks before it asks would read "blocked" for something nobody was asked about, and never ask. guest.js puts that right with this.
ipcMain.on('may', (e, name) => { let v; try { if (guests.has(e.sender.id) && e.senderFrame === e.sender.mainFrame) v = said(new URL(e.senderFrame.url).origin, name === 'camera' ? 'media:video' : 'media:audio', e.sender.id, !!shellFor(e.sender.id)?.isPrivate); } catch { /* it just left */ } e.returnValue = v === undefined ? 'prompt' : v ? 'granted' : 'denied'; });
handle('devtools', (s, id) => { const wc = guestOf(s, id); if (wc) wc.isDevToolsOpened() ? wc.closeDevTools() : wc.openDevTools({ mode: 'detach' }); });
handle('print', (s, id) => guestOf(s, id)?.print());
/* ---------- your Glide account (see sync.js) ---------- */
const { Sync, HOSTS: SYNC } = require('./sync'), sync = new Sync({ folder: app.getPath('userData'), safe: safeStorage, app: process.env.GLIDE_TEST && !app.isPackaged ? { id: 'glide-id', secret: 'not-a-secret' } : (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'google.json'), 'utf8')); } catch { return null; } })(), open: u => SYNC.open ? SYNC.open(u) : shell.openExternal(u), tell: st => { for (const s of shells.values()) if (!s.isPrivate && !s.win.isDestroyed()) s.win.webContents.send('ev', { type: 'sync', st }); } });
handle('sync', async (s, what, a = {}) => {
  if (s.isPrivate) return null; const say = p => p.catch(e => { if (!e.kind) console.log('sync', e.message); return { error: e.kind || 'google' }; });
  switch (what) {
    case 'state': return sync.state(); case 'signIn': return say(sync.signIn().then(r => { if (!s.win.isDestroyed()) { s.win.show(); s.win.focus(); } return r; })); case 'cancel': return sync.cancel(); case 'signOut': return say(sync.signOut()); case 'erase': return say(sync.erase());
    case 'use': return sync.use(String(a.part), a.on); case 'done': return sync.done(a);
    case 'sync': { if (!sync.me.at) { const to = F('before-account'); try { fs.mkdirSync(to, { recursive: true }); for (const n of ['state.json', 'music.json', 'history.json', 'assistant/notes.json']) if (fs.existsSync(F(n))) fs.copyFileSync(F(n), path.join(to, path.basename(n))); } catch (e) { console.log('sync', e.message); return { error: 'google' }; } } return sync.sync(a); } // the first time two sets of things come together: a copy of how it was stays here
  }
});

/* ---------- passwords (see vault.js) ---------- */
const TESTING = process.env.GLIDE_TEST && !app.isPackaged, vault = new Vault({ file: F('vault.json'), safe: safeStorage });
Object.defineProperty(vault, 'touch', TESTING ? { value: null, writable: true } : { get: () => MAC && systemPreferences.canPromptTouchID() ? () => systemPreferences.promptTouchID('open your passwords') : null });
const entered = new Map(), names = new Map(), questions = new Map(), strong = new Map(); const waved = new Set(), sameOne = p => require('crypto').createHash('sha256').update([p.site.base, p.user, p.password].join('\n')).digest('hex'); let qSeq = 0, bin = null; // waved: passwords they pressed X on. Not asked about again until Glide starts anew // what was typed waits here, in memory only, until the answer to "Save it?"
const vaultSays = m => { for (const s of shells.values()) if (!s.isPrivate && !s.win.isDestroyed()) s.win.webContents.send('ev', { type: 'vault', ...m }); };
const lockVault = () => { if (vault.lock()) { bin = null; strong.clear(); vaultSays({ what: 'state' }); } };
const wakeVault = () => vault.key || vault.f?.how === 'none' && vault.unlock().then(r => r.ok); // nothing to ask for
async function settle(id) { // the sign-in box is gone, so it probably worked
  const p = entered.get(id); entered.delete(id); if (!p || Date.now() - p.at > 9e4 || vault.isNever(p.url) || waved.has(sameOne(p))) return; let is = 'new', was = ''; await wakeVault();
  if (vault.key) { const own = strong.get(p.password), x = own && vault.box.items.find(y => y.id === own); if (x) { strong.delete(p.password); if (p.user && !x.user) vault.save({ ...x, url: undefined, user: p.user }); return vaultSays({ what: 'state' }); } const c = vault.compare(p.url, p.user, p.password); if (c.is === 'same') return; is = c.is; p.entry = c.id; was = c.user || ''; }
  for (const [k, q] of questions) if (Date.now() - q.at > 6e5) questions.delete(k); questions.set(++qSeq, p); tell(id, { type: 'vault', what: 'ask', ask: qSeq, host: p.site.host, user: p.user || was, len: p.password.length, is });
}
ipcMain.on('vault', async (e, what, o = {}) => { // from pages: believed only about what is on that page. Where it is, Glide looks up itself
  const id = e.sender.id, s = shellFor(id); if (!s || s.isPrivate || !e.senderFrame || e.senderFrame !== e.sender.mainFrame) return; const url = e.senderFrame.url, site = placeOf(url), str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
  if (what === 'ready') { const p = entered.get(id); if (p && o.pass) entered.delete(id); else if (p) settle(id); return; } if (!site || !o || typeof o !== 'object') return;
  if (what === 'hide') return tell(id, { type: 'vault', what }); if ((what === 'key' || what === 'field') && Date.now() - (e.sender.glideDriven || 0) < 1500) return; // the assistant clicked or pressed that: only a person may fill in a password
  if (what === 'key') return ['ArrowDown', 'ArrowUp', 'Enter', 'Escape'].includes(o.key) && tell(id, { type: 'vault', what, key: o.key });
  if (what === 'user') return void names.set(id, { base: site.base, user: str(o.user, 300) }); if (what === 'gone') return settle(id);
  if (what === 'typed') { const n = names.get(id), password = str(o.password, 1000); if (password) entered.set(id, { url, site, user: str(o.user, 300) || (n?.base === site.base ? n.user : ''), password, at: Date.now() }); return; }
  if (what === 'field' && Array.isArray(o.rect) && o.rect.length === 4 && o.rect.every(Number.isFinite)) { await vault.ready(); await wakeVault(); tell(id, { type: 'vault', what, rect: o.rect.map(v => Math.max(-1, Math.min(2, v))), fresh: !!o.fresh, alone: !!o.alone, user: str(o.user, 300), max: o.max | 0, host: site.host, list: vault.key ? vault.match(url) : [], state: vault.status() }); }
});
const vaultOps = {
  status: async () => (await vault.ready()).status(), create: (_s, a) => vault.create(a), unlock: (_s, a) => vault.unlock(a), lock: () => lockVault(), list: () => vault.list(), reveal: (_s, a) => vault.reveal(a.id), generate: (_s, a) => generate(a), change: (_s, a) => vault.change(a), reset: (_s, a) => vault.reset(a), lockMin: (_s, a) => vault.setLockMin(a.min),
  save: (_s, a) => vault.save(a), remove: (_s, a) => { bin = vault.remove(a.id); return true; }, undo: () => { if (bin) vault.putBack(bin); bin = null; },
  match: (s, a) => { const wc = guestOf(s, a.wcId); return wc ? vault.match(wc.mainFrame.url) : []; },
  fill: (s, a) => { const wc = guestOf(s, a.wcId); if (!wc) return; const url = wc.mainFrame.url, x = vault.give(a.id, url); wc.focus(); wc.mainFrame.send('vault-fill', { ...x, from: new URL(url).origin }); return true; },
  strong: (s, a) => { const wc = guestOf(s, a.wcId); if (!wc) return; const url = wc.mainFrame.url, user = String(a.user || '').slice(0, 300), password = generate({ length: a.max >= 8 ? Math.min(20, a.max) : 20 }), old = user && vault.match(url).find(m => m.exact && m.user.toLowerCase() === user.toLowerCase()); vault.need(); strong.set(password, old ? vault.save({ ...vault.find(old.id), url: undefined, password }) : vault.save({ url: new URL(url).origin, user, password })); wc.focus(); wc.mainFrame.send('vault-fill', { user: '', password, fresh: true, from: new URL(url).origin }); return true; }, // saved before it is used, so it can't get lost
  keep: (_s, a) => { const p = questions.get(a.ask); if (!p) throw new Error('That took too long. Sign in again and I’ll ask again.'); const c = vault.compare(p.url, a.user, p.password); if (c.is !== 'same') vault.save(c.is === 'update' ? { ...vault.find(c.id), url: undefined, user: a.user || c.user, password: p.password } : { url: p.site.origin, user: a.user, password: p.password }); questions.delete(a.ask); return c.is; },
  drop: (_s, a) => { const p = questions.get(a.ask); questions.delete(a.ask); if (p && a.never) vault.never(p.url); else if (p && a.waved) waved.add(sameOne(p)); },
  copy: async (_s, a) => { const x = vault.find(a.id); if (a.what !== 'user') await clip.secret(x.password); else if (!clip.OFF) await clipboard.writeText(x.user); return true; },
};
const CHANGES = new Set(['create', 'unlock', 'save', 'remove', 'undo', 'strong', 'keep', 'reset', 'change']);
handle('vault', async (s, op, a) => { if (s.isPrivate) return { error: 'Not in incognito.' }; if (!Object.hasOwn(vaultOps, op)) return { error: 'Unknown.' }; try { const r = await vaultOps[op](s, a || {}); if (CHANGES.has(op) && !r?.error) vaultSays({ what: 'state' }); return r; } catch (e) { return { error: e.message === 'locked' ? 'Your passwords are locked.' : e.message, locked: e.message === 'locked' }; } });
app.whenReady().then(() => { for (const e of ['lock-screen', 'suspend']) powerMonitor.on(e, () => vault.f?.how !== 'none' && lockVault()); setInterval(() => { const now = Date.now(); for (const [k, p] of entered) if (now - p.at > 9e4) entered.delete(k); for (const [k, q] of questions) if (now - q.at > 6e5) questions.delete(k); if (vault.idle()) { bin = null; strong.clear(); vaultSays({ what: 'state' }); } }, 10e3); });
app.on('before-quit', () => { vault.lock(); });

handle('copy', (_s, t) => clipboard.writeText(String(t)));
handle('dl', (_s, id, action, file) => {
  const d = downloads.get(id);
  if (action === 'cancel') d?.item?.cancel();
  if (action === 'show') { const f = d?.file || file; if (f && fs.existsSync(f)) shell.showItemInFolder(f); else return false; }
  return true;
});
handle('reveal', (_s, file) => { if (typeof file === 'string' && fs.existsSync(file)) shell.showItemInFolder(file); });
handle('clearData', async s => { const ses = session.fromPartition(s.partition); await ses.clearStorageData(); await ses.clearCache(); if (!s.isPrivate) await music.account.signOut(); });
// A page may keep something for its very last moment: Discord puts a hidden sign-in back, an editor saves what you just typed. Closing a window skips that moment, so Glide gives it to
// every page first, for a second at most. A computer that is shutting down isn't kept waiting.
let parted = false, parting = false;
const pagesOf = wid => [...guests].filter(([, w]) => !wid || w === wid).map(([id]) => webContents.fromId(id)).filter(wc => wc && !wc.isDestroyed() && isWeb(wc.getURL()));
const lastWords = l => l.forEach(wc => smooth.wake(wc, true)) || Promise.race([Promise.all(l.map(wc => new Promise(done => { wc.once('destroyed', done); wc.once('render-process-gone', done); try { wc.close({ waitForBeforeUnload: true }); } catch { done(); } }))), new Promise(r => setTimeout(r, 1200))]);
app.whenReady().then(() => powerMonitor.on('shutdown', () => { parted = true; }));
app.on('before-quit', e => {
  if (parted) return; const l = pagesOf(); if (!l.length) return void (parted = true); e.preventDefault(); if (parting) return; parting = true;
  lastWords(l).then(() => { parted = true; app.quit(); });
});
app.on('before-quit', () => { session.fromPartition(MAIN_PARTITION).cookies.flushStore().catch(() => {}); session.fromPartition(MAIN_PARTITION).flushStorageData(); }); // sign-ins are safely on disk before Glide closes or updates
handle('makeDefault', () => WIN ? shell.openExternal('ms-settings:defaultapps?registeredAppUser=Glide') : app.setAsDefaultProtocolClient('http') && app.setAsDefaultProtocolClient('https'));
handle('isDefault', () => WIN ? app.getApplicationNameForProtocol('https://') === 'Glide' : app.isDefaultProtocolClient('https'));
handle('leaveIncognito', s => { if (s.isPrivate) setImmediate(leaveIncognito); });
handle('privateWindow', (_s, url) => { createWindow({ isPrivate: true, url: String(url || '') }); });
const uiCalls = new Map(); let uiSeq = 0;
const mainShell = () => [...shells.values()].find(s => !s.isPrivate && !s.win.isDestroyed());
assistant.start({
  send: m => mainShell()?.win.webContents.send('ev', m),
  ui: (name, args) => new Promise(res => { const s = mainShell(); if (!s) return res({ error: 'Glide has no window open.' }); const id = ++uiSeq, t = setTimeout(() => { uiCalls.delete(id); res({ error: 'Glide did not answer.' }); }, 20000); uiCalls.set(id, r => { clearTimeout(t); uiCalls.delete(id); res(r); }); s.win.webContents.send('ev', { type: 'assist-call', id, name, args }); }),
  picture, page: id => { const s = mainShell(); return s && guestOf(s, id); },
  paste: (wc, img) => clip.paste(wc, img),
});
const ASSIST = {
  info: () => assistant.info(), send: o => assistant.send(o), stop: () => assistant.stop(), answer: a => assistant.answer(a.id, a.ok, a.always), reset: () => assistant.reset(), lost: () => hands.lost(), use: u => assistant.setUse(u), memory: m => assistant.setMemory(m),
  reply: a => { uiCalls.get(a.id)?.(a.r); }, loadChats: () => readJSON('assistant/chats.json', []), keepFile: a => assistant.file.keep(a), saveFile: id => assistant.file.save(id), dropFiles: ids => assistant.file.drop(ids), getFile: id => assistant.file.get(id), dragFile: async (id, s) => { const f = assistant.file.out(id); if (!f) return; const i = nativeImage.createFromPath(f), icon = i.isEmpty() ? await app.getFileIcon(f) : i.resize({ width: 96 }); if (!process.env.GLIDE_TEST) s.win.webContents.startDrag({ file: f, icon }); }, copyFile: async id => { const i = assistant.file.image(id); if (!i) return false; await copyPicture(i); return true; }, saveChats: c => { fs.mkdirSync(F('assistant'), { recursive: true }); writeJSON('assistant/chats.json', c); },
};
handle('assist', (s, op, a) => { if (s.isPrivate || !Object.hasOwn(ASSIST, op)) throw new Error('not allowed'); return ASSIST[op](a, s); });
hands.start({ ui: (n, a) => assistant.host().ui(n, a), spot: (wc, how) => assistant.inPage(wc, how === 'keep' ? 'keep()' : 'putBack()'), place: g => { const s = mainShell(); return !s ? null : g.place === 'page' ? guestOf(s, g.at) : s.win.webContents; } });
notes.start(m => mainShell()?.win.webContents.send('ev', m));
handle('timers', (s, op, a) => { if (s.isPrivate) throw new Error('not allowed'); return timers.op(op, a || {}); });
app.whenReady().then(() => timers.start({ send: m => { for (const s of shells.values()) if (!s.isPrivate && !s.win.isDestroyed()) s.win.webContents.send('ev', m); }, idle: () => { if (!shells.size) lastGone(); } }));
dot.setup({ name: () => settings.name || os.userInfo().username, openUrl: u => { if (!mainShell()) return openExternalUrl(u); const w = mainShell().win; if (w.isMinimized()) w.restore(); w.show(); openExternalUrl(u); }, front: () => { const s = mainShell(); if (!s) return void createWindow(); if (s.win.isMinimized()) s.win.restore(); s.win.show(); if (!process.env.GLIDE_TEST) app.focus({ steal: true }); }, settings: () => { dot.host.front(); setTimeout(() => mainShell()?.win.webContents.send('ev', { type: 'cmd', name: 'dot-settings' }), mainShell() ? 60 : 1500); }, changed: i => mainShell()?.win.webContents.send('ev', { type: 'dot', info: i }) });
app.whenReady().then(() => dot.start());
handle('dot', (s, op, a) => { if (s.isPrivate) throw new Error('not allowed'); return dot.op(op, a); });
const NOTES = {
  begin(o, s) { const wc = guestOf(s, o.wcId); if (!wc) throw new Error('no page'); notes.begin({ wc, id: String(o.id), hear: !!o.hear, from: Number.isFinite(o.from) ? o.from : null, to: Number.isFinite(o.to) ? o.to : null }).catch(e => console.error('notes:', e.message)); }, finish: () => notes.finish(), drop: () => notes.drop(), write: o => notes.write(o), cancel: () => notes.cancel(), pdf: o => notes.pdf(o),
  peek: (o, s) => { const wc = guestOf(s, o.wcId); return wc ? notes.peek(wc) : {}; },
  seek: (o, s) => { const wc = guestOf(s, o.wcId); return wc ? notes.seek(wc, o.t) : false; }, show: f => notes.show(String(f)), load: () => readJSON('assistant/notes.json', []), save: l => { fs.mkdirSync(F('assistant'), { recursive: true }); writeJSON('assistant/notes.json', l); },
};
handle('notes', (s, op, a) => { if (s.isPrivate || !Object.hasOwn(NOTES, op)) throw new Error('not allowed'); return NOTES[op](a, s); });
handle('music', (s, op, a) => music.call(op, a, s.isPrivate, s.win, url => s.win.webContents.send('ev', { type: 'open', url, how: 'foreground' })));
handle('winButton', (s, b) => { const w = s.win; if (b === 'min') w.minimize(); if (b === 'max') w.isMaximized() ? w.unmaximize() : w.maximize(); if (b === 'close') w.close(); });
handle('update', () => update.status);
handle('checkUpdate', () => update.check());
handle('installUpdate', () => update.install());
handle('getUpdate', () => { const r = require('../package.json').glideRepo; if (r) shell.openExternal(`https://github.com/${r}/releases/latest`); });
handle('trafficLights', (s, on) => MAC && s.win.setWindowButtonVisibility(!!on));
handle('tabMenu', (s, items) => new Promise(res => {
  let picked = null;
  const build = list => list.map(i => i === '-' ? { type: 'separator' } : { label: String(i.label), enabled: i.enabled !== false, submenu: i.items && build(i.items), click: i.items ? undefined : () => { picked = i.id; } });
  Menu.buildFromTemplate(build(items)).popup({ window: s.win, callback: () => setTimeout(() => res(picked), 30) });
}));

/* ---------- menu ---------- */
function buildMenu() {
  // Windows: Ctrl instead of Cmd, and the few combinations that would clash there.
  const FIX = { 'Cmd+Y': 'Ctrl+H', 'Cmd+Alt+I': 'Ctrl+Shift+I' };
  const keys = m => MAC ? m : m.map(i => ({ ...i, ...(i.submenu ? { submenu: keys(i.submenu) } : {}), ...(i.accelerator ? { accelerator: FIX[i.accelerator] || (/^Ctrl\+\d$/.test(i.accelerator) ? i.accelerator.replace('Ctrl', 'Alt') : i.accelerator.replace('Cmd', 'Ctrl')) } : {}) }));
  const shellWin = w => w && [...shells.values()].find(s => s.win === w);
  const c = (label, accelerator, name, arg) => ({ label, accelerator, click: (_i, w) => {
    const s = shellWin(w);
    if (s) return s.win.webContents.send('ev', { type: 'cmd', name, arg });
    if (name === 'close-tab') return w?.close();
    if (!w && !shells.size) createWindow();
  } });
  const hide = m => ({ ...m, visible: false, acceleratorWorksWhenHidden: true });
  const nums = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  Menu.setApplicationMenu(Menu.buildFromTemplate(keys([
    { label: 'Glide', submenu: !MAC ? [c('Settings…', 'Cmd+,', 'settings'), { role: 'quit' }] : [{ role: 'about' }, c('Check for Updates…', undefined, 'check-update'), { type: 'separator' }, c('Settings…', 'Cmd+,', 'settings'), { type: 'separator' }, { role: 'services' }, { type: 'separator' }, { role: 'hide' }, { role: 'hideOthers' }, { role: 'unhide' }, { type: 'separator' }, { role: 'quit' }] },
    { label: 'File', submenu: [c('New Tab', 'Cmd+T', 'new-tab'), { label: 'Open or Leave Incognito', accelerator: 'Cmd+Shift+N', click: (_i, w) => isPriv(w) ? leaveIncognito() : createWindow({ isPrivate: true }) }, c('New Space', 'Cmd+Alt+N', 'new-space'), { type: 'separator' }, c('Close Tab', 'Cmd+W', 'close-tab'), c('Reopen Closed Tab', 'Cmd+Shift+T', 'reopen'), { role: 'close', label: 'Close Window', accelerator: 'Cmd+Shift+W' }, { type: 'separator' }, c('Snap Page', 'Cmd+Shift+S', 'snap'), c('Snip Part of Page', 'Cmd+Alt+S', 'snip'), c('Print…', 'Cmd+P', 'print')] },
    { label: 'Edit', submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'pasteAndMatchStyle' }, { role: 'selectAll' }, { type: 'separator' }, c('Copy Page Link', 'Cmd+Shift+C', 'copy-link'), c('Find on Page', 'Cmd+F', 'find'), c('Find Next', 'Cmd+G', 'find-next'), c('Find Previous', 'Cmd+Shift+G', 'find-prev')] },
    { label: 'View', submenu: [c('Address & Commands', 'Cmd+L', 'address'), c('All Tabs', 'Cmd+E', 'overview'), c('Assistant', 'Cmd+J', 'assistant'), c('Take Notes', 'Cmd+Shift+Y', 'notes'), c('Focus Timer', 'Cmd+Shift+F', 'focus'), c('Timer', 'Cmd+Alt+T', 'timer'), c('Passwords', 'Cmd+Shift+L', 'passwords'), c('Show or Hide Sidebar', 'Cmd+\\', 'sidebar'), { type: 'separator' }, c('Reload', 'Cmd+R', 'reload'), c('Reload Without Cache', 'Cmd+Shift+R', 'hard-reload'), { type: 'separator' }, c('Zoom In', 'Cmd+Plus', 'zoom-in'), hide(c('Zoom In', 'Cmd+=', 'zoom-in')), c('Zoom Out', 'Cmd+-', 'zoom-out'), c('Actual Size', 'Cmd+0', 'zoom-reset'), { type: 'separator' }, c('Reader View', 'Cmd+Shift+E', 'reader'), c('Zap Something', 'Cmd+Shift+X', 'zap'), c('Dim Page', 'Cmd+Shift+D', 'dim'), { type: 'separator' }, c('Page Developer Tools', 'Cmd+Alt+I', 'devtools'), { role: 'togglefullscreen' }] },
    { label: 'History', submenu: [c('Back', 'Cmd+[', 'back'), c('Forward', 'Cmd+]', 'forward'), ...(MAC ? [] : [c('Back', 'Alt+Left', 'back'), c('Forward', 'Alt+Right', 'forward'), c('Reload', 'F5', 'reload')]), { type: 'separator' }, c('Library', 'Cmd+Y', 'library'), c('Downloads', 'Cmd+Shift+J', 'downloads')] },
    { label: 'Tabs', submenu: [c('Next Tab', 'Ctrl+Tab', 'next-tab'), c('Previous Tab', 'Ctrl+Shift+Tab', 'prev-tab'), { type: 'separator' }, c('Bookmark Page', 'Cmd+D', 'bookmark'), c('Pin or Unpin Tab', 'Cmd+Alt+P', 'pin'), c('Split View', 'Cmd+Shift+\\', 'split'), { type: 'separator' }, ...nums.map(n => hide(c('Tab ' + n, 'Cmd+' + n, 'tab-n', n))), ...nums.map(n => hide(c('Space ' + n, 'Ctrl+' + n, 'space-n', n)))] },
    ...(MAC ? [{ role: 'windowMenu' }] : []), // on Windows it would take Ctrl+W
  ])));
}

/* ---------- lifecycle ---------- */
if (!process.env.GLIDE_TEST && !app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', (_e, argv) => { const u = urlIn(argv); if (u) return openExternalUrl(u); const s = [...shells.values()].find(x => !x.isPrivate) || createWindow() && null; if (s) { if (s.win.isMinimized()) s.win.restore(); s.win.show(); s.win.focus(); } });
app.on('open-url', (e, url) => { e.preventDefault(); openExternalUrl(url); });
app.whenReady().then(async () => {
  buildMenu();
  if (WIN) { const u = urlIn(process.argv); if (u) pendingUrls.push(u); }
  const eng = loadEngine();
  if (fs.existsSync(F('adblock-engine.bin'))) await eng; // cached: ready before the first page loads
  createWindow();
  update.start(m => { for (const s of shells.values()) if (!s.win.isDestroyed()) s.win.webContents.send('ev', { type: 'update', ...m }); });
  if (process.env.GLIDE_TEST && !app.isPackaged) require(process.env.GLIDE_TEST)({ app, shells, guests, webContents, createWindow });
});
// Reading the ad-block lists leaves about 90 MB of scraps behind, and this process rarely has a reason to sweep by itself. So it is swept once after starting, and later when a lot has piled up and nobody is busy.
{ let sweep = null, low = 0; const heap = () => process.memoryUsage().heapUsed / 1e6, tidy = () => { try { if (!sweep) { require('v8').setFlagsFromString('--expose_gc'); sweep = require('vm').runInNewContext('gc'); } sweep(); low = heap(); } catch { /* then it goes the usual way */ } };
  app.whenReady().then(() => { setTimeout(tidy, 15000); setInterval(() => { if (heap() > low + 45 && powerMonitor.getSystemIdleTime() > 2) tidy(); }, 60000); }); }
app.on('activate', () => { if (![...shells.values()].some(s => !s.isPrivate)) createWindow(); });
// On a Mac Glide stays in the Dock with no windows, unless an update is waiting: then closing it is the moment to install.
const downloading = () => [...downloads.values()].some(d => d.item);
const lastGone = () => { if (shells.size || returning && !quitting || timers.busy && !quitting /* a timer still has to ring */) return; if (!MAC || update.ready && !downloading()) app.quit(); };
app.on('window-all-closed', lastGone);
