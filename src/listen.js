'use strict';
// Hears a tab and turns speech into text on this computer. The sound is never saved and never leaves the machine.
const { app, BrowserWindow, ipcMain, net, protocol, session } = require('electron');
const crypto = require('crypto'), fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, 'listen/out'), DIR = path.join(app.getPath('userData'), 'speech'), MODEL = require('./listen/model.json'), wait = ms => new Promise(r => setTimeout(r, ms));
protocol.registerSchemesAsPrivileged([{ scheme: 'glide-listen', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
const home = () => process.env.GLIDE_MODELS && !app.isPackaged ? process.env.GLIDE_MODELS : DIR, fileOf = f => path.join(home(), MODEL.name, f);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json', '.wav': 'audio/wav' };
let ses = null, target = null, S = null, getting = null, kind = null; // kind: 'gpu' when the graphics chip can do the heavy half, else 'cpu'
const files = k => [...MODEL.files, MODEL[k]], sizeOf = k => files(k).reduce((n, f) => n + f[1], 0);
const HOW = { gpu: { device: { encoder_model: 'webgpu', decoder_model_merged: 'wasm' }, dtype: { encoder_model: 'fp16', decoder_model_merged: 'q8' } }, cpu: { device: 'wasm', dtype: 'q8' } };

function prepare() {
  if (ses) return ses; ses = session.fromPartition('glide-listen');
  ses.protocol.handle('glide-listen', async q => {
    const p = decodeURIComponent(new URL(q.url).pathname), f = p === '/' ? path.join(OUT, 'index.html') : p.startsWith('/models/') ? path.join(home(), p.slice(8)) : path.join(OUT, p), roots = [OUT, home()];
    if (!roots.some(r => path.resolve(f).startsWith(path.resolve(r) + path.sep)) || !fs.existsSync(f)) return new Response('', { status: 404 });
    const { Readable } = require('stream'); return new Response(Readable.toWeb(fs.createReadStream(f)), { headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'content-length': String(fs.statSync(f).size), 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp', 'cross-origin-resource-policy': 'same-origin',
      'content-security-policy': "default-src 'none'; script-src 'self' blob: 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self' blob:; media-src 'self' blob:" } });
  });
  ses.webRequest.onBeforeRequest((d, cb) => cb({ cancel: !/^(glide-listen|blob|devtools):/.test(d.url) })); // no internet for this one
  ses.setPermissionRequestHandler((_w, p, cb) => cb(p === 'media' || p === 'display-capture')); ses.setPermissionCheckHandler((_w, p) => p === 'media' || p === 'display-capture');
  ses.setDisplayMediaRequestHandler((_q, cb) => { const f = target && !target.isDestroyed() && target.mainFrame; if (!f) return cb({}); cb({ video: f, audio: f, enableLocalEcho: app.isPackaged || !process.env.GLIDE_HEAR /* you keep hearing the page. Tests turn that off to stay silent */ }); });
  return ses;
}

/* ---------- the speech model: one download, checked byte for byte ---------- */
const have = k => files(k).every(([f, size]) => { try { return fs.statSync(fileOf(f)).size === size; } catch { return false; } });
function getModel(k, tell) {
  if (have(k)) return Promise.resolve();
  getting ??= (async () => {
    const all = sizeOf(k); let got = 0;
    for (const [f, size, sha] of files(k)) {
      const to = fileOf(f); try { if (fs.statSync(to).size === size) { got += size; continue; } } catch { /* not here yet */ }
      fs.mkdirSync(path.dirname(to), { recursive: true }); const r = await net.fetch(`https://huggingface.co/${MODEL.repo}/resolve/${MODEL.revision}/${f}`, { signal: AbortSignal.timeout(45 * 6e4) }); if (!r.ok) throw new Error('download failed: ' + r.status);
      const h = crypto.createHash('sha256'), out = fs.createWriteStream(to + '.part'); let n = 0, broke = null; out.on('error', e => { broke = e; }); try { for await (const c of r.body) { n += c.length; if (n > size) throw new Error('file is too big'); h.update(c); if (broke) throw broke; if (!out.write(c)) await Promise.race([new Promise(a => out.once('drain', a)), wait(20000)]); tell((got + n) / all); } } finally { await new Promise(a => out.end(a)); }
      if (n !== size || h.digest('hex') !== sha) throw new Error('the download was damaged'); fs.renameSync(to + '.part', to); got += size;
    }
  })().finally(() => { getting = null; });
  return getting;
}

/* ---------- one listening session ---------- */
ipcMain.on('listen', (e, m) => { if (M?.win && !M.win.isDestroyed() && e.sender === M.win.webContents) { if (m?.mic) M.on?.(m); } else if (S && e.sender === S.win?.webContents) S.on(m); });
async function open() {
  const win = new BrowserWindow({ show: false, width: 300, height: 200, webPreferences: { session: prepare(), preload: path.join(__dirname, 'listen/preload.js'), sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } });
  win.webContents.on('will-navigate', e => e.preventDefault()); win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); await win.loadURL('glide-listen://app/'); return win;
}
const inWin = (w, code) => w.webContents.executeJavaScript(code, true);

/* ---------- the microphone, for Dot: its own hidden page, kept ready for a few minutes ---------- */
let M = null; // { win, on, ready, idle, turn }
const mic = {
  async start(on, wide) { // on(message): getting, on, level, hearing, thinking, text, nothing, error. wide: keep listening, one text for each sentence
    M ||= { win: null, turn: 0 }; const me = M, n = ++me.turn, mine = () => M === me && me.turn === n; clearTimeout(me.idle); me.on = m => { if (mine()) on(m); };
    const boot = async k => { if (!have(k)) { const size = sizeOf(k); me.on({ t: 'getting', v: 0, size }); let last = 0; await getModel(k, v => { if (Date.now() - last > 200) { last = Date.now(); me.on({ t: 'getting', v, size }); } }); } if (M !== me) return; await inWin(me.win, `boot(${JSON.stringify({ name: MODEL.name, ...HOW[k] })})`); kind = k; };
    try {
      me.ready ||= (async () => {
        me.win = await open(); if (M !== me) return me.win.destroy(); me.win.webContents.on('render-process-gone', () => { me.on({ t: 'error', message: 'The speech helper stopped.' }); if (M === me) this.drop(); }); const code = fs.readFileSync(path.join(__dirname, 'listen/mic.js'), 'utf8') + ';true';
        const k = kind || (process.env.GLIDE_SPEECH === 'cpu' || !await inWin(me.win, 'gpu()') ? 'cpu' : 'gpu'); try { await boot(k); } catch (e) { if (k === 'cpu' || M !== me) throw e; await me.win.loadURL('glide-listen://app/'); await boot('cpu'); } if (M === me) await inWin(me.win, code);
      })(); await me.ready; if (!mine()) return; await inWin(me.win, `mic.start(${!app.isPackaged && process.env.GLIDE_DOT_VOICE ? JSON.stringify(process.env.GLIDE_DOT_VOICE) : '""'},${!!wide})`);
    } catch (e) { me.on({ t: 'error', message: String(e.message || e) }); if (M === me && !me.up) this.drop(); }
  },
  enough() { if (M?.win && !M.win.isDestroyed()) inWin(M.win, 'window.mic?.enough()').catch(() => {}); this.rest(); },
  stop() { if (!M) return; M.turn++; if (M.win && !M.win.isDestroyed()) inWin(M.win, 'window.mic?.stop()').catch(() => {}); this.rest(); },
  rest() { const me = M; if (!me) return; clearTimeout(me.idle); me.idle = setTimeout(() => { if (M === me) this.drop(); }, 5 * 6e4); },
  drop() { const me = M; M = null; clearTimeout(me?.idle); me?.win && !me.win.isDestroyed() && me.win.destroy(); },
};
module.exports = {
  mic,
  get active() { return !!S; },
  async start(wc, on, file) { // on(message): getting, loading, ready, level, queue, text, gone, finished, error
    if (S) throw new Error('already listening'); const me = S = { on, win: null }, mine = () => S === me;
    const boot = async k => {
      if (!have(k)) { const size = sizeOf(k); on({ t: 'getting', v: 0, size }); let last = 0; await getModel(k, v => { if (mine() && Date.now() - last > 200) { last = Date.now(); on({ t: 'getting', v, size }); } }); if (!mine()) return; on({ t: 'loading' }); }
      await inWin(me.win, `boot(${JSON.stringify({ name: MODEL.name, ...HOW[k] })})`); kind = k;
    };
    try {
      on({ t: 'loading' }); me.win = await open(); if (!mine()) return me.win.destroy();
      me.win.webContents.on('render-process-gone', () => { if (mine()) { on({ t: 'error', message: 'The speech helper stopped.' }); this.drop(); } });
      target = wc; const k = kind || (process.env.GLIDE_SPEECH === 'cpu' || !await inWin(me.win, 'gpu()') ? 'cpu' : 'gpu');
      try { await boot(k); } catch (e) { if (k === 'cpu' || !mine()) throw e; await me.win.loadURL('glide-listen://app/'); await boot('cpu'); }
      if (!mine()) return; if (file) await inWin(me.win, `hearFile(${JSON.stringify(file)})`); else await inWin(me.win, 'start()'); if (mine()) on({ t: 'ready' });
    } catch (e) { if (mine()) { on({ t: 'error', message: e.message }); this.drop(); } }
  },
  async stop() { const me = S; if (!me) return; if (!me.win) return this.drop(); await inWin(me.win, 'stop()').catch(() => this.drop()); },
  drop() { const me = S; S = null; target = null; me?.win && !me.win.isDestroyed() && me.win.destroy(); },
};
