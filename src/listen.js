'use strict';
// Hears a tab and turns speech into text on this computer. The sound is never saved and never leaves the machine.
const { app, BrowserWindow, ipcMain, net, protocol, session } = require('electron');
const crypto = require('crypto'), fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, 'listen/out'), DIR = path.join(app.getPath('userData'), 'speech'), MODEL = require('./listen/model.json'), PACK = require('./listen/packs.json'), { HINT } = require('./dot-ears'), wait = ms => new Promise(r => setTimeout(r, ms));
protocol.registerSchemesAsPrivileged([{ scheme: 'glide-listen', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
const home = () => process.env.GLIDE_MODELS && !app.isPackaged ? process.env.GLIDE_MODELS : DIR, fileOf = (f, name = MODEL.name) => path.join(home(), name, f);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json', '.wav': 'audio/wav' };
let ses = null, target = null, S = null, getting = null, kind = null; // kind: 'gpu' when the graphics chip can do the heavy half, else 'cpu'
const files = k => [...MODEL.files, MODEL[k]], sizeOf = k => files(k).reduce((n, f) => n + f[1], 0);
const LEAN = { executionProviders: [{ name: 'webgpu', storageBufferCacheMode: 'lazyRelease' }] }; // gives graphics memory back after each piece, about 600 MB
const HOW = { gpu: { device: { encoder_model: 'webgpu', decoder_model_merged: 'wasm' }, dtype: { encoder_model: 'fp16', decoder_model_merged: 'q8' } }, cpu: { device: 'wasm', dtype: 'q8' }, sharp: { device: { encoder_model: 'webgpu', decoder_model_merged: 'webgpu' }, dtype: 'q4', opt: LEAN }, tags: { device: 'webgpu', dtype: 'q4f16', opt: LEAN } };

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
  getting ??= fetchAll(files(k).map(f => [MODEL, ...f]), tell).finally(() => { getting = null; });
  return getting;
}
async function fetchAll(list, tell) {
    const all = list.reduce((n, f) => n + f[2], 0); let got = 0;
    for (const [from, f, size, sha] of list) {
      const to = fileOf(f, from.name); try { if (fs.statSync(to).size === size) { got += size; continue; } } catch { /* not here yet */ }
      fs.mkdirSync(path.dirname(to), { recursive: true }); const r = await net.fetch(`https://huggingface.co/${from.repo}/resolve/${from.revision}/${f}`, { signal: AbortSignal.timeout(45 * 6e4) }); if (!r.ok) throw new Error('download failed: ' + r.status);
      const h = crypto.createHash('sha256'), out = fs.createWriteStream(to + '.part'); let n = 0, broke = null; out.on('error', e => { broke = e; }); try { for await (const c of r.body) { n += c.length; if (n > size) throw new Error('file is too big'); h.update(c); if (broke) throw broke; if (!out.write(c)) await Promise.race([new Promise(a => out.once('drain', a)), wait(20000)]); tell((got + n) / all); } } finally { await new Promise(a => out.end(a)); }
      if (n !== size || h.digest('hex') !== sha) throw new Error('the download was damaged'); fs.renameSync(to + '.part', to); got += size;
    }
}
/* ---------- bigger models, only for people who ask for them: 'ears' (sharper hearing for Dot) and 'voice' ---------- */
const parts = p => PACK[p].flatMap(m => m.files.map(f => [m, ...f])), packs = new Map();
const pack = {
  size: p => parts(p).reduce((n, f) => n + f[2], 0), have: p => parts(p).every(([m, f, size]) => { try { return fs.statSync(fileOf(f, m.name)).size === size; } catch { return false; } }), at: p => packs.get(p)?.v ?? null,
  get(p) { if (this.have(p)) return Promise.resolve(); if (!packs.has(p)) { const o = { v: 0 }; o.done = fetchAll(parts(p), v => { o.v = v; }).finally(() => packs.delete(p)); packs.set(p, o); } return packs.get(p).done; },
  old: p => p === 'ears' && !pack.have('ears') && pack.have('before'), // the ears from before 3.29 keep working until the new ones are here
  tidy() { if (this.have('ears')) fs.rm(path.join(home(), PACK.before[0].name), { recursive: true, force: true }, () => {}); },
  drop(p) { if (!packs.has(p)) for (const m of [...PACK[p], ...(p === 'ears' ? PACK.before : [])]) fs.rmSync(path.join(home(), m.name), { recursive: true, force: true, maxRetries: 4, retryDelay: 150 }); },
  async fits() { const w = await open(); try { return !!await inWin(w, 'gpu()'); } finally { w.destroy(); } }, // can this graphics chip run them?
};

/* ---------- one listening session ---------- */
ipcMain.on('listen', (e, m) => { if (V?.win && !V.win.isDestroyed() && e.sender === V.win.webContents) { if (m?.voice) V.hear(m); } else if (M?.win && !M.win.isDestroyed() && e.sender === M.win.webContents) { if (m?.mic) M.on?.(m); } else if (S && e.sender === S.win?.webContents) S.on(m); });
async function open() {
  const win = new BrowserWindow({ show: false, width: 300, height: 200, webPreferences: { session: prepare(), preload: path.join(__dirname, 'listen/preload.js'), sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' } });
  win.webContents.on('will-navigate', e => e.preventDefault()); win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); await win.loadURL('glide-listen://app/'); return win;
}
const inWin = (w, code) => w.webContents.executeJavaScript(code, true);

/* ---------- the microphone, for Dot: its own hidden page, kept ready for a few minutes ---------- */
let M = null; // { win, on, ready, idle, turn }
const mic = {
  async start(on, wide, only) { // on(message): getting, on, level, hearing, thinking, text, nothing, error. wide: keep listening, one text for each sentence
    M ||= { win: null, turn: 0 }; const me = M, n = ++me.turn, mine = () => M === me && me.turn === n; clearTimeout(me.idle); me.on = m => { if (mine()) on(m); };
    const boot = async (k, fresh) => { if (pack.have('ears') && !me.dull) try { const gpu = k === 'gpu'; await inWin(me.win, `boot(${JSON.stringify({ name: PACK.ears[0].name, parakeet: true, ...(gpu ? { tags: { name: PACK.ears[1].name, ...HOW.tags } } : {}) })})`); me.sharp = true; kind = k; return; } catch (e) { if (M !== me) return; console.error('ears', e.message); me.dull = true; await fresh(); }
      else if (k === 'gpu' && pack.have('before') && !me.dull) try { await inWin(me.win, `boot(${JSON.stringify({ name: PACK.before[0].name, ...HOW.sharp, tags: { name: PACK.before[1].name, ...HOW.tags } })})`); me.sharp = true; kind = k; return; } catch (e) { if (M !== me) return; console.error('ears', e.message); me.dull = true; await fresh(); } if (!have(k)) { const size = sizeOf(k); me.on({ t: 'getting', v: 0, size }); let last = 0; await getModel(k, v => { if (Date.now() - last > 200) { last = Date.now(); me.on({ t: 'getting', v, size }); } }); } if (M !== me) return; await inWin(me.win, `boot(${JSON.stringify({ name: MODEL.name, ...HOW[k] })})`); kind = k; };
    try {
      me.ready ||= (async () => {
        me.win = await open(); if (M !== me) return me.win.destroy(); me.win.webContents.on('render-process-gone', () => { me.on({ t: 'error', message: 'The speech helper stopped.' }); if (M === me) this.drop(); }); const code = fs.readFileSync(path.join(__dirname, 'listen/mic.js'), 'utf8') + `;mic.hint=${JSON.stringify(HINT)};mic.nap=${!app.isPackaged && +process.env.GLIDE_DOT_NAP || (pack.have('ears') ? 5 * 6e4 : 45e3)};true`;
        const k = kind || (process.env.GLIDE_SPEECH === 'cpu' || !await inWin(me.win, 'gpu()') ? 'cpu' : 'gpu'), fresh = async () => { await me.win.loadURL('glide-listen://app/'); if (me.live) { await inWin(me.win, code); if (me.how) await inWin(me.win, me.how); } }; // a page that starts over goes on listening
        const load = async () => { try { await boot(k, fresh); } catch (e) { if (k === 'cpu' || M !== me) throw e; await fresh(); await boot('cpu', fresh); } };
        me.live = have(k) || pack.have('ears') || k === 'gpu' && pack.have('before'); if (!me.live) { await load(); if (M === me) await inWin(me.win, code); return; } // it has to be downloaded first
        await inWin(me.win, code); load().catch(e => { me.on({ t: 'error', message: String(e.message || e) }); if (M === me) this.drop(); }); // hears them while the model is still loading
      })(); await me.ready; if (only) return this.rest(); if (!mine()) return; me.how = `mic.start(${!app.isPackaged && process.env.GLIDE_DOT_VOICE ? JSON.stringify(process.env.GLIDE_DOT_VOICE) : '""'},${!!wide})`; await inWin(me.win, me.how);
    } catch (e) { me.on({ t: 'error', message: String(e.message || e) }); if (M === me && !me.up) this.drop(); }
  },
  warm() { if (!M && pack.have('ears')) this.start(() => {}, false, true).catch(() => {}); }, // the sharper ears take a few seconds to load, so that starts before anyone talks. The microphone stays closed
  enough() { if (M?.win && !M.win.isDestroyed()) inWin(M.win, 'window.mic?.enough()').catch(() => {}); this.rest(); },
  stop() { if (!M) return; M.turn++; M.how = ''; if (M.win && !M.win.isDestroyed()) inWin(M.win, 'window.mic?.stop()').catch(() => {}); this.rest(); },
  rest() { const me = M; if (!me) return; clearTimeout(me.idle); me.idle = setTimeout(() => { if (M === me) this.drop(); }, 3 * 6e4); },
  get sharp() { return !!M?.sharp; }, get running() { return !!M; },
  drop() { const me = M; M = null; clearTimeout(me?.idle); me?.win && !me.win.isDestroyed() && me.win.destroy(); },
};
/* ---------- Dot's voice: another hidden page, also without internet ---------- */
let V = null, spokenTurn = 0; // { win, ready, on, idle, hear }
const voice = {
  quiet: !app.isPackaged && !!process.env.GLIDE_TEST, // tests never play anything aloud
  async warm() { const me = V ||= { win: null }; clearTimeout(me.idle); me.idle = setTimeout(() => { if (V === me) this.drop(); }, 6e4); me.hear ||= m => { if (V === me) this.on?.(m); };
    try { await (me.ready ||= (async () => { me.win = await open(); if (V !== me) return me.win.destroy(); me.win.webContents.setAudioMuted(this.quiet); me.win.webContents.on('render-process-gone', () => { if (V === me) { this.drop(); this.on?.({ t: 'quiet' }); } }); const gpu = process.env.GLIDE_SPEECH !== 'cpu' && await inWin(me.win, 'gpu()'); await inWin(me.win, fs.readFileSync(path.join(__dirname, 'listen/speak.js'), 'utf8') + ';true'); await inWin(me.win, `voice.load(${JSON.stringify({ name: PACK.voice[0].name, gpu })})`); })()); return V === me; } catch (e) { if (V === me) this.drop(); throw e; } },
  async say(o) { const n = spokenTurn; if (await this.warm() && n === spokenTurn) await inWin(V.win, `voice.say(${JSON.stringify(o)})`); },
  stop() { spokenTurn++; if (V?.win && !V.win.isDestroyed()) inWin(V.win, 'window.voice?.stop()').catch(() => {}); },
  drop() { const me = V; V = null; clearTimeout(me?.idle); me?.win && !me.win.isDestroyed() && me.win.destroy(); },
};
module.exports = {
  mic, pack, voice,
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
