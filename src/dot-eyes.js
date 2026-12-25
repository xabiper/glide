'use strict';
// Dot's live eyes. While it works (and while someone is talking to it) a hidden page watches the screen, so a picture is always ready and Dot knows when things have stopped moving.
// Pictures stay in memory and are replaced ten times a second. When Dot has nothing to do for a while it closes its eyes again.
const { BrowserWindow, desktopCapturer, session, systemPreferences } = require('electron'), path = require('path'), openPage = require('./page');
const MAC = process.platform === 'darwin', wait = ms => new Promise(r => setTimeout(r, ms)); let me = null, idle = null, ses = null, wanted = null, sour = 0;
function own() {
  if (ses) return ses; ses = session.fromPartition('glide-dot-eyes'); ses.webRequest.onBeforeRequest((d, cb) => cb({ cancel: !/^(file|blob|devtools):/.test(d.url) }));
  const ok = p => p === 'media' || p === 'display-capture'; ses.setPermissionRequestHandler((_w, p, cb) => cb(ok(p))); ses.setPermissionCheckHandler((_w, p) => ok(p));
  ses.setDisplayMediaRequestHandler(async (_q, cb) => { try { if (Eyes.pretend) return cb({ video: Eyes.pretend() }); const l = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } }), s = l.find(x => String(x.display_id) === String(wanted)) || l[0]; cb(s ? { video: s } : {}); } catch { cb({}); } }); return ses;
}
const run = c => me?.win && !me.win.isDestroyed() ? me.win.webContents.executeJavaScript(c, true) : Promise.resolve(null);
const Eyes = {
  pretend: null, // tests watch a page of their own instead of the real screen
  get on() { return !!me?.up; }, get display() { return me?.id; },
  may: () => !!Eyes.pretend || !MAC || systemPreferences.getMediaAccessStatus('screen') === 'granted',
  // opens them on this display. Resolves to true once there is a picture
  open(id) {
    this.rest(); if (me && me.id === id) return me.ready; if (!this.may() || Date.now() < sour) return Promise.resolve(false); this.close(); wanted = id; const m = me = { id, win: null, up: false };
    return m.ready = (async () => { try {
      m.win = new BrowserWindow({ show: false, width: 200, height: 120, webPreferences: { session: own(), sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } }); m.win.webContents.on('will-navigate', e => e.preventDefault()); m.win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); m.win.webContents.on('render-process-gone', () => { if (me === m) this.close(); });
      await openPage(m.win, path.join(__dirname, '../ui/dot-eyes.html')); if (me !== m) return false; m.up = !!await Promise.race([run('eyes.start()'), wait(5000)]); if (me !== m) return false; if (!m.up) { this.close(); sour = Date.now() + 6e4; } return m.up;
    } catch (e) { console.error('eyes', e.message); if (me === m) this.close(); sour = Date.now() + 6e4; return false; } })();
  },
  rest(ms = 12e4) { clearTimeout(idle); idle = setTimeout(() => this.close(), ms); },
  close() { const m = me; me = null; clearTimeout(idle); if (m?.win && !m.win.isDestroyed()) m.win.destroy(); },
  async shot(w, h) { return this.on ? await run(`eyes.shot(${w | 0},${h | 0})`).catch(() => '') || '' : ''; },
  mask: l => run(`eyes.mask(${JSON.stringify(l)})`).catch(() => {}), keep: () => run('eyes.keep()').catch(() => {}),
  async still(o = {}) { if (!this.on) return wait(o.blind ?? 220); return run(`eyes.still(${JSON.stringify(o)})`).catch(() => {}); },
  changed: o => run(`eyes.changed(${JSON.stringify(o)})`).catch(() => false), end: () => run('eyes.end?.()').catch(() => {}),
};
// The same for the web page in front in Glide. Glide draws that itself, so it needs no permission and sees only the page.
Eyes.Page = class {
  constructor() { this.wc = null; this.base = null; } get on() { return !!this.wc && !this.wc.isDestroyed(); }
  async small() { if (!this.on) return null; const i = await Promise.race([this.wc.capturePage().catch(() => null), wait(1500)]); return i && !i.isEmpty() ? i.resize({ width: 160, height: 100, quality: 'good' }).toBitmap() : null; }
  diff(a, b, part) { if (!a || !b || a.length !== b.length) return a === b ? 0 : 1e4; const W = 160, k = Math.round(a.length / 4 / W) || 100, [x0, y0, x1, y1] = part ? [part[0] * W, part[1] * k, (part[0] + part[2]) * W, (part[1] + part[3]) * k] : [0, 0, W, k]; let n = 0; for (let y = Math.max(0, Math.floor(y0)); y < Math.min(k, y1); y++) for (let x = Math.max(0, Math.floor(x0)); x < Math.min(W, x1); x++) { const i = (y * W + x) * 4; if (Math.abs(a[i] + a[i + 1] * 6 + a[i + 2] * 3 - b[i] - b[i + 1] * 6 - b[i + 2] * 3) > 130) n++; } return n; }
  async keep() { this.base = await this.small(); }
  async still({ soon = 100, max = 900 } = {}) { const end = Date.now() + max; await wait(soon); let a = await this.small(); while (Date.now() < end) { await wait(60); const b = await this.small(); if (this.diff(a, b) < 14) return; a = b; } }
  async changed({ max = 8000, part = null, least = 34 } = {}) { const end = Date.now() + max; for (;;) { if (this.diff(this.base, await this.small(), part) >= least) return true; if (Date.now() >= end) return false; await wait(140); } }
};
module.exports = Eyes;
