'use strict';
// Keeps Glide up to date from GitHub releases. Checks quietly, downloads in the background, installs on click or when Glide closes.
// An update only counts if its manifest is signed with our private key and every byte matches, so a hijacked repo or network can't push code.
const { app, net } = require('electron');
const { spawn, execFile } = require('child_process');
const crypto = require('crypto'), fs = require('fs'), path = require('path');
const REPO = require('../package.json').glideRepo, KEY = require('./update-key.pub.json').key;
const TARGET = `${process.platform}-${process.arch}`, DIR = path.join(app.getPath('userData'), 'updates');
const BASE = process.env.GLIDE_UPDATE_BASE || (REPO ? `https://github.com/${REPO}/releases` : ''); // signatures are checked whatever the source
const MAC = process.platform === 'darwin', LOG = path.join(app.getPath('userData'), 'update.log'); // what the last updates did
const sh = (cmd, args) => new Promise((res, rej) => execFile(cmd, args, e => e ? rej(e) : res()));
const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
const appPath = () => path.resolve(process.execPath, '../../..'); // Glide.app on a Mac

const st = { state: 'idle', version: null, notes: '', pct: 0, error: '' }; // idle | checking | downloading | ready | manual | error
let listen = () => {}, busy = null, ready = null, applied = false, relaunch = false;
const set = o => { Object.assign(st, o); listen({ ...st }); };

function open(text) {
  const { payload, sig } = JSON.parse(text), key = crypto.createPublicKey({ key: Buffer.from(KEY, 'base64'), format: 'der', type: 'spki' });
  if (!crypto.verify(null, Buffer.from(payload), key, Buffer.from(sig, 'base64'))) throw new Error('bad signature');
  const m = JSON.parse(payload); if (!/^\d+\.\d+\.\d+$/.test(m.version)) throw new Error('bad version'); return m;
}

async function download(url, file, want) {
  const r = await net.fetch(url, { signal: AbortSignal.timeout(30 * 60e3) }); if (!r.ok) throw new Error('download failed: ' + r.status);
  const hash = crypto.createHash('sha512'), out = fs.createWriteStream(file); let got = 0, shown = 0;
  try {
    for await (const chunk of r.body) {
      got += chunk.length; if (got > want.size) throw new Error('file is too big'); hash.update(chunk);
      if (!out.write(chunk)) await new Promise((res, rej) => { out.once('drain', res); out.once('error', rej); });
      const p = Math.floor(got / want.size * 100); if (p > shown) { shown = p; set({ pct: p }); }
    }
  } finally { await new Promise(res => out.end(res)); }
  if (got !== want.size || hash.digest('hex') !== want.sha512) throw new Error('file does not match');
}

function canReplace() { // running from a disk image, a read-only place or macOS's quarantine copy: it can't be swapped
  if (!MAC) return true; const a = appPath(); if (a.includes('/AppTranslocation/')) return false;
  try { fs.accessSync(path.dirname(a), fs.constants.W_OK); fs.accessSync(a, fs.constants.W_OK); return true; } catch { return false; }
}

async function check() {
  if (!BASE || !app.isPackaged && !process.env.GLIDE_UPDATE_BASE) return { ...st };
  if (busy) return busy;
  busy = (async () => {
    try {
      if (!ready) set({ state: 'checking', error: '' });
      const r = await net.fetch(`${BASE}/latest/download/latest.json`, { cache: 'no-store', signal: AbortSignal.timeout(20e3) });
      if (!r.ok) throw new Error(r.status === 404 ? 'no release yet' : 'server said ' + r.status);
      const m = open(await r.text()), f = m.files[TARGET];
      if (!f || !newer(m.version, app.getVersion())) { if (!ready) set({ state: 'idle' }); return; }
      if (ready?.version === m.version) return;
      if (!canReplace()) return set({ state: 'manual', version: m.version, notes: m.notes });
      if (!ready) set({ state: 'downloading', version: m.version, notes: m.notes, pct: 0 });
      const dir = path.join(DIR, `${m.version}-${Date.now().toString(36)}`); fs.mkdirSync(dir, { recursive: true });
      const file = path.join(dir, MAC ? 'Glide.zip' : 'Glide-Setup.exe');
      await download(`${BASE}/download/v${m.version}/${encodeURIComponent(f.name)}`, file, f);
      let run = file;
      if (MAC) { await sh('/usr/bin/ditto', ['-x', '-k', file, dir]); run = path.join(dir, 'Glide.app'); await sh('/usr/bin/codesign', ['--verify', '--deep', '--strict', run]); fs.unlinkSync(file); }
      ready = { version: m.version, dir, run }; set({ state: 'ready', version: m.version, notes: m.notes });
    } catch (e) { console.error('update check:', e.message); if (!ready) set({ state: 'error', error: e.message }); }
  })().finally(() => { busy = null; });
  await busy; return { ...st };
}

// Runs after Glide has quit: swap the app, put the old one back if anything goes wrong, reopen if you clicked.
// macOS can ignore a single `open` right after an app quits and moves, so this keeps going until the new Glide is really running.
const SWAP = `exec >>"$6" 2>&1; echo "$(date '+%F %T') closing, reopen=$5"
n=0; while kill -0 "$1" 2>/dev/null; do n=$((n+1)); [ $n -gt 300 ] && { echo "old one never quit"; exit 1; }; sleep .1; done
mv "$2" "$4" && { mv "$3" "$2" || { echo "swap failed, putting the old one back"; mv "$4" "$2"; }; }
[ "$5" = 1 ] || { echo "installed"; exit 0; }
up() { pgrep -f "^$RX( |\\$)" >/dev/null; }
RX=$(printf '%s' "$2/Contents/MacOS/Glide" | sed 's/[][\\.*^$+?(){}|]/\\\\&/g')
/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f "$2"
i=0; while [ $i -lt 8 ]; do i=$((i+1))
  if [ -n "$GLIDE_DATA" ]; then /usr/bin/open --env "GLIDE_DATA=$GLIDE_DATA" "$2" --args --updated; else /usr/bin/open "$2" --args --updated; fi; echo "open $i: $?"
  k=0; while [ $k -lt 8 ]; do k=$((k+1)); sleep .25; if up; then sleep 1; up && { echo "running"; exit 0; }; fi; done
done
echo "open never worked, starting it directly"; "$2/Contents/MacOS/Glide" --updated >/dev/null 2>&1 &
exit 0`;
function apply() {
  if (!ready || applied) return; applied = true;
  const o = { detached: true, stdio: 'ignore' };
  if (MAC) spawn('/bin/sh', ['-c', SWAP, 'glide-update', String(process.pid), appPath(), ready.run, path.join(ready.dir, 'old.app'), relaunch ? '1' : '0', LOG], { ...o, cwd: '/' }).unref();
  else spawn(ready.run, ['--updated', '/S', ...(relaunch ? ['--force-run'] : [])], o).unref();
}

module.exports = {
  check, get status() { return { ...st }; }, get ready() { return !!ready; },
  install() { if (!ready) return false; relaunch = true; app.quit(); return true; },
  start(fn) {
    listen = fn; app.on('will-quit', apply);
    // Leftovers from earlier updates. Only this folder, which only Glide writes to.
    // original-fs, because Electron's own fs treats app.asar as a folder and then can't delete it.
    require('original-fs').promises.rm(DIR, { recursive: true, force: true }).catch(() => {}).then(() => { setTimeout(check, process.env.GLIDE_UPDATE_BASE ? 500 : 12e3); setInterval(check, 30 * 6e4).unref(); });
    let last = Date.now(); app.on('browser-window-focus', () => { if (Date.now() - last > 10 * 6e4) { last = Date.now(); check(); } }); // coming back to Glide looks again
  },
};
