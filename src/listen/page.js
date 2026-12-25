// Hidden page that hears one tab and cuts the sound into pieces at natural pauses. Pieces live in memory only and are dropped once read.
const RATE = 16000, MIN = 7 * RATE, MAX = 27 * RATE, QUIET = Math.round(.38 * RATE);
let worker, ctx, stream, buf = [], len = 0, at = 0, total = 0, still = 0, voiced = 0, floor = .004, id = 0, waiting = 0, stopping = false, lvl = 0, lvlN = 0;
const say = m => window.listen.send(m), rms = a => { let s = 0; for (const v of a) s += v * v; return Math.sqrt(s / a.length); };
function cut() {
  if (!len) return; const a = new Float32Array(len); let o = 0; for (const b of buf) { a.set(b, o); o += b.length; } const start = at, spoke = voiced; buf = []; len = 0; at = total; voiced = 0; still = 0;
  if (spoke < .35 * RATE) return; waiting++; const n = ++id; starts.set(n, [start / RATE, (start + a.length) / RATE]); worker.postMessage({ t: 'hear', id: n, audio: a }, [a.buffer]); say({ t: 'queue', n: waiting });
}
const starts = new Map();
function take(a) {
  const r = rms(a); lvl = Math.max(lvl, r); if (++lvlN >= 1) { say({ t: 'level', v: lvl }); lvl = 0; lvlN = 0; } floor = r < floor ? floor * .9 + r * .1 : Math.min(.012, floor * 1.0006); const loud = r > Math.max(.0022, floor * 2.2);
  if (!len && !loud) { total += a.length; at = total; return; } buf.push(a); len += a.length; total += a.length; if (loud) { voiced += a.length; still = 0; } else still += a.length;
  const need = QUIET * (len > 15 * RATE ? .26 : len > 8 * RATE ? .5 : 1); // the longer it gets, the shorter the pause it settles for
  if (len >= MIN && still >= need || len >= MAX || still > 2.5 * RATE) cut();
}
const finish = () => { if (stopping && !waiting) say({ t: 'finished' }); };
window.gpu = async () => { try { return !!(await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' }))?.features.has('shader-f16'); } catch { return false; } };
// The speech model takes a lot of memory, so Dot's ears let it go when nobody talks (nap) and bring it back at the first sound (rouse).
let setup = null; const unready = () => { window.booted = new Promise(r => { window.ready = r; }); }; unready();
window.nap = () => { if (!worker || !setup) return; worker.terminate(); worker = null; unready(); };
window.rouse = () => { if (!worker && setup) boot(setup).catch(e => say({ t: 'error', mic: true, message: e.message })); };
window.boot = o => new Promise((res, rej) => {
  setup = null; worker = new Worker('/worker.js', { type: 'module' }); worker.onerror = e => rej(new Error(e.message));
  worker.onmessage = ({ data: m }) => { if (m.t === 'loaded') { if (!o.tags || m.id === 'tags') { window.tags = !!o.tags; setup = o; ready(worker); res(true); } else worker.postMessage({ t: 'loadTags', id: 'tags', ...o.tags }); return; } if (m.t === 'error' && (!m.id || m.id === 'tags')) return rej(new Error(m.message)); if (!starts.has(m.id)) return; waiting--; const [from, to] = starts.get(m.id); starts.delete(m.id); say(m.t === 'text' ? { t: 'text', text: m.text, from, to, ms: m.ms, language: m.language, left: waiting } : { t: 'trouble', message: m.message }); finish(); };
  worker.postMessage({ t: 'load', ...o, threads: self.crossOriginIsolated ? Math.max(1, Math.min(o.parakeet ? 6 : 4, navigator.hardwareConcurrency - 3)) : 1 });
});
window.start = async () => {
  stream = await navigator.mediaDevices.getDisplayMedia({ video: { width: 64, height: 64, frameRate: 1 }, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); for (const t of stream.getVideoTracks()) t.stop(); // only the sound is wanted
  if (!stream.getAudioTracks().length) throw new Error('no sound track'); ctx = new AudioContext({ sampleRate: RATE }); await ctx.audioWorklet.addModule('/tap.js'); const n = new AudioWorkletNode(ctx, 'tap', { numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' });
  n.port.onmessage = e => { if (!stopping) take(e.data); }; ctx.createMediaStreamSource(new MediaStream(stream.getAudioTracks())).connect(n); stream.getAudioTracks()[0].onended = () => say({ t: 'gone' }); await ctx.resume(); return true;
};
window.stop = () => { cut(); stopping = true; stream?.getTracks().forEach(t => t.stop()); ctx?.close(); finish(); return true; };
window.hearFile = async url => { const c = new OfflineAudioContext(1, RATE, RATE), a = (await c.decodeAudioData(await (await fetch(url)).arrayBuffer())).getChannelData(0); for (let i = 0; i + 1600 <= a.length; i += 1600) take(a.slice(i, i + 1600)); cut(); stopping = true; return a.length / RATE; };
