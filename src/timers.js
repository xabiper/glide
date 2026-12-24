'use strict';
// Timers and alarms. They run here and not in a page, so they still go off when the window is closed, another app is in front, or Glide was restarted in between.
const { app, BrowserWindow, ipcMain, powerMonitor, powerSaveBlocker, screen } = require('electron'); const fs = require('fs'), path = require('path');
const FILE = path.join(app.getPath('userData'), 'timers.json'), TEST = !!process.env.GLIDE_TEST && !app.isPackaged, MAC = process.platform === 'darwin', DAY = 864e5, SOUNDS = ['Beeps', 'Pulse', 'Bell'], clamp = (v, a, b) => Math.min(b, Math.max(a, v));
let list = [], conf = { snooze: 5, sound: 'Beeps', loud: 90 }, host = null, win = null, t = null, awake = null, seq = Date.now(), hush = new Set();
try { const s = JSON.parse(fs.readFileSync(FILE, 'utf8')); list = (s.list || []).filter(x => x && Number.isFinite(x.end) && Number.isFinite(x.len)); Object.assign(conf, s.conf); } catch { /* first time */ }
const save = () => { try { fs.writeFileSync(FILE + '.tmp', JSON.stringify({ list, conf }), { mode: 0o600 }); fs.renameSync(FILE + '.tmp', FILE); } catch (e) { console.error('timers', e.message); } };
const left = x => Math.max(0, x.paused ?? x.end - Date.now()), running = () => list.filter(x => !x.rang && x.paused == null), state = () => ({ list: list.map(x => ({ ...x, left: left(x) })), conf, sounds: SOUNDS });
const tell = () => { host?.send({ type: 'timers', ...state() }); if (win && !win.isDestroyed()) win.webContents.send('alarm', { list: list.filter(x => x.rang), conf, quiet: [...hush], test: TEST }); };

function changed() { // after anything: save, wait for the next one, and stay awake only while something is running
  save(); clearTimeout(t); const r = running(); if (r.length) t = setTimeout(check, clamp(Math.min(...r.map(x => x.end)) - Date.now(), 0, 2e9)); if (r.length && awake === null) awake = powerSaveBlocker.start('prevent-app-suspension'); if (!r.length && awake !== null) { powerSaveBlocker.stop(awake); awake = null; }
  if (list.some(x => x.rang)) open(); else close(); tell(); if (!list.length) host?.idle();
}
function check() { let n = 0; for (const x of running()) if (x.end <= Date.now() + 15) { x.rang = Date.now(); x.late = x.rang - x.end > 9e4; n++; const id = x.id, at = x.rang; setTimeout(() => { const y = list.find(z => z.id === id); if (y?.rang === at) { hush.add(id); tell(); } }, 10 * 6e4).unref(); } changed(); return n; } // it rings for ten minutes, then only the card stays

/* ---------- the card that pops up, over every app ---------- */
const W = 372; let tall = 190;
const corner = () => { const a = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea; return { x: a.x + a.width - W - 6, y: a.y + 6, width: W, height: tall }; };
function open() {
  if (win && !win.isDestroyed()) return; const me = win = new BrowserWindow({ ...corner(), show: false, frame: false, transparent: true, hasShadow: false, resizable: false, movable: true, minimizable: false, maximizable: false, fullscreenable: false, skipTaskbar: true, acceptFirstMouse: true, alwaysOnTop: true, title: 'Timer', ...(MAC ? { type: 'panel' } : {}), webPreferences: { preload: path.join(__dirname, 'alarm-preload.js'), sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false, partition: 'glide-alarm', autoplayPolicy: 'no-user-gesture-required', backgroundThrottling: false } });
  me.setAlwaysOnTop(true, 'screen-saver'); if (MAC) me.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true }); if (TEST) me.webContents.setAudioMuted(true);
  me.webContents.on('will-navigate', e => e.preventDefault()); me.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); me.webContents.on('render-process-gone', () => { if (win === me) { close(); setTimeout(changed, 300); } });
  me.on('closed', () => { if (win !== me) return; win = null; for (const x of list) if (x.rang) hush.add(x.id); }); require('./page')(me, path.join(__dirname, '../ui/alarm.html')).then(() => { if (win !== me || me.isDestroyed()) return; tell(); me.showInactive(); if (!TEST) app.dock?.bounce('critical'); }, () => { if (win !== me) return; win = null; if (!me.isDestroyed()) me.destroy(); setTimeout(changed, 2000); }); // a timer has to ring, so it starts over
}
function close() { const w = win; win = null; if (w && !w.isDestroyed()) { w.webContents.send('alarm', { list: [], conf }); setTimeout(() => { if (!w.isDestroyed()) w.destroy(); host?.idle(); }, 260); } }

/* ---------- what you can do with them ---------- */
const get = id => list.find(x => x.id === id), name_ = s => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 80);
function next(at) { const m = String(at).match(/^(\d{1,2}):(\d{2})$/); if (!m || +m[1] > 23 || +m[2] > 59) return null; const d = new Date(); d.setHours(+m[1], +m[2], 0, 0); if (d <= Date.now()) d.setDate(d.getDate() + 1); return d.getTime(); }
const OPS = {
  state,
  add({ ms, at, name }) { const end = at ? next(at) : Date.now() + Math.round(ms); if (!end || !Number.isFinite(end) || end - Date.now() < 900 || end - Date.now() > DAY + 6e4) throw new Error('Pick between 1 second and 24 hours.'); if (list.length >= 20) throw new Error('That is a lot of timers. Remove one first.'); const x = { id: 't' + (++seq).toString(36), name: name_(name), len: end - Date.now(), end, paused: null, rang: 0, snoozed: 0, ...(at ? { at } : {}) }; list.push(x); changed(); return x; },
  pause({ id, on }) { const x = get(id); if (!x || x.rang) return; if (on && x.paused == null) x.paused = left(x); else if (!on && x.paused != null) { x.end = Date.now() + x.paused; x.paused = null; } changed(); },
  remove({ id }) { list = list.filter(x => x.id !== id); hush.delete(id); changed(); },
  snooze({ id, minutes }) { if (minutes) conf.snooze = clamp(Math.round(minutes), 1, 180); const x = get(id); if (!x?.rang) return tell(), save(); hush.delete(id); Object.assign(x, { first: x.first || x.len, rang: 0, late: false, paused: null, len: conf.snooze * 6e4, end: Date.now() + conf.snooze * 6e4, snoozed: x.snoozed + 1 }); changed(); },
  again({ id }) { const x = get(id); if (!x?.rang) return; hush.delete(id); const len = x.first || x.len; Object.assign(x, { rang: 0, late: false, end: Date.now() + len, len, snoozed: 0 }); changed(); },
  conf(c) { if (Number.isFinite(c.snooze)) conf.snooze = clamp(Math.round(c.snooze), 1, 180); if (SOUNDS.includes(c.sound)) conf.sound = c.sound; if (Number.isFinite(c.loud)) conf.loud = clamp(Math.round(c.loud), 10, 100); save(); tell(); },
};
const long = ms => { let s = Math.round(ms / 1000); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); s %= 60; return [h && `${h} h`, m && `${m} min`, s && !h && `${s} s`].filter(Boolean).join(' ') || '0 s'; };
module.exports = {
  start(h) { host = h; powerMonitor.on('resume', check); if (list.length) { for (const x of list) if (x.rang) hush.add(x.id); changed(); } },
  op: (name, a = {}) => { if (!Object.hasOwn(OPS, name)) throw new Error('not allowed'); return OPS[name](a); }, get busy() { return running().length > 0 || list.some(x => x.rang && !hush.has(x.id)); }, get win() { return win; }, check,
  tool(a) { // for the assistant
    const l = list, pickOne = () => { const n = name_(a.name).toLowerCase(), c = n ? l.filter(x => x.name.toLowerCase().includes(n)) : l; return c; };
    if (a.do === 'start') { const ms = ((a.hours || 0) * 3600 + (a.minutes || 0) * 60 + (a.seconds || 0)) * 1000; if (!ms && !a.at) return 'Say how long, or a time.'; if (a.snooze_minutes) OPS.conf({ snooze: a.snooze_minutes }); const x = OPS.add({ ms, at: a.at, name: a.name }); return `Started${x.name ? ` “${x.name}”` : ''}: rings ${a.at ? 'at ' + a.at : 'in ' + long(x.len)}. It shows in the sidebar. Snooze is ${conf.snooze} min.`; }
    if (a.do === 'settings') { OPS.conf({ snooze: a.snooze_minutes, sound: a.sound, loud: a.loudness }); return `Snooze ${conf.snooze} min, sound ${conf.sound}, loudness ${conf.loud}%.`; }
    if (a.do === 'list') return l.map(x => `${x.name || 'Timer'}: ${x.rang ? 'ringing now' : x.paused != null ? `paused with ${long(left(x))} left` : `${long(left(x))} left`}`).join('\n') || 'No timers.'; const c = pickOne(); if (!c.length) return 'There is no timer like that.'; if (c.length > 1 && a.name === undefined && a.do !== 'dismiss' && a.do !== 'snooze') return `Which one? ${c.map(x => x.name || long(left(x))).join(', ')}`;
    for (const x of c) { if (a.do === 'stop' || a.do === 'dismiss' && x.rang) OPS.remove({ id: x.id }); if (a.do === 'pause' || a.do === 'resume') OPS.pause({ id: x.id, on: a.do === 'pause' }); if (a.do === 'snooze' && x.rang) OPS.snooze({ id: x.id, minutes: a.snooze_minutes }); } return 'Done.';
  },
};
ipcMain.handle('alarm', (e, op, a = {}) => { if (!win || win.isDestroyed() || e.sender !== win.webContents) throw new Error('not allowed'); if (op === 'tall') { tall = clamp(Math.ceil(a.h) || 190, 120, 720); const b = win.getBounds(); win.setBounds({ ...b, height: tall }); return; } if (op === 'sound') return fs.promises.readFile(path.join(__dirname, '../ui/media', `a-${conf.sound.toLowerCase()}.wav`)); if (['snooze', 'remove', 'again', 'conf'].includes(op)) return void OPS[op](a); throw new Error('not allowed'); });
