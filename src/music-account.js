'use strict';
// Music's own link to a YouTube account. There is none unless the person asks for it: Music keeps its cookies apart from the tabs, so what plays there never reaches
// the account they use on YouTube. Signing in is only worth it with YouTube Premium, which takes the ads away. It happens on Google's own page in a window of its own,
// where Glide only looks at whether it worked. Passwords are never read.
const { session, BrowserWindow } = require('electron');
const PART = 'persist:glide-music', YT = 'https://www.youtube.com', own = { ua: '' };
const START = 'https://accounts.google.com/ServiceLogin?service=youtube&hl=en&continue=' + encodeURIComponent(YT + '/signin?action_handle_signin=true&app=desktop&next=%2F');
const ses = () => session.fromPartition(PART), wait = ms => new Promise(r => setTimeout(r, ms)), hostOf = u => { try { return new URL(u).host; } catch { return ''; } };
const linked = async () => (await ses().cookies.get({ url: YT + '/' }).catch(() => [])).some(c => /^(LOGIN_INFO|SAPISID|__Secure-[13]PSID)$/.test(c.name) && c.value);
// YouTube's logo says Premium for people who have it: true, false, or null when the page doesn't tell
const LOGO = `(()=>{const m=/"topbarLogoRenderer":\\{"iconImage":\\{"iconType":"(\\w+)"/.exec(document.documentElement.innerHTML);return m?/PREMIUM/.test(m[1]):null})()`;
let open = null; // one sign-in at a time

function signIn(parent, link) {
  if (open) { open.win.focus(); return open.done; }
  const win = new BrowserWindow({ parent, width: 500, height: 700, minWidth: 380, minHeight: 480, title: 'Sign in for Music', autoHideMenuBar: true, fullscreenable: false, webPreferences: { session: ses(), sandbox: true, contextIsolation: true, nodeIntegration: false } }), wc = win.webContents;
  wc.setAudioMuted(true); wc.setUserAgent(own.ua || wc.getUserAgent()); // Google only lets a browser in that says what it is
  win.on('page-title-updated', e => e.preventDefault()); wc.on('did-navigate', (_e, u) => win.setTitle('Sign in for Music · ' + hostOf(u))); // always shows whose page it is
  const web = e => { if (!/^https:\/\//.test(e.url)) e.preventDefault(); }; wc.on('will-navigate', web); wc.on('will-redirect', web); wc.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) link(url); return { action: 'deny' }; });
  let premium = null, busy = false;
  wc.on('did-stop-loading', async () => {
    if (busy || !/^(www|m)\.youtube\.com$/.test(hostOf(wc.getURL()))) return; busy = true;
    for (let i = 0; i < 20 && !win.isDestroyed(); i++) { if (await linked()) { if (!win.isDestroyed()) premium = await wc.executeJavaScript(LOGO).catch(() => null); if (!win.isDestroyed()) win.close(); break; } await wait(250); } busy = false;
  });
  const done = new Promise(r => win.on('closed', async () => { open = null; await ses().cookies.flushStore().catch(() => {}); const on = await linked(); r({ on, premium: on ? premium : null }); }));
  open = { win, done }; wc.loadURL(START).catch(() => {}); return done;
}
async function signOut() { if (open) open.win.close(); await ses().clearStorageData(); await ses().clearCache(); return { on: false, premium: null }; }
module.exports = { own, linked, signIn, signOut, START, busy: () => open?.win || null };
