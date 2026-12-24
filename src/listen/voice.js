// Text to speech, on this computer, for Dot. Runs Supertonic in its own thread; nothing here can reach the internet.
// The steps follow Supertone's own example (github.com/supertone-inc/supertonic, MIT).
import * as ort from 'onnxruntime-web';
ort.env.wasm.wasmPaths = { mjs: new URL('/ort/ort.mjs', self.location.origin).href, wasm: new URL('/ort/ort.wasm', self.location.origin).href };
let M = null; const styles = new Map(), json = async u => (await fetch(u)).json(), T = (type, data, dims) => new ort.Tensor(type, data, dims);

async function load({ name, gpu, threads }) {
  ort.env.wasm.numThreads = threads; const at = `/models/${name}/onnx/`, open = async (f, heavy) => ort.InferenceSession.create(new Uint8Array(await (await fetch(at + f)).arrayBuffer()), { executionProviders: heavy && gpu ? [{ name: 'webgpu', storageBufferCacheMode: 'lazyRelease' }, 'wasm'] : ['wasm'], graphOptimizationLevel: 'all' });
  // the biggest first and one at a time: less memory at the peak
  const cfg = await json(at + 'tts.json'), index = await json(at + 'unicode_indexer.json'), est = await open('vector_estimator.onnx', true), voc = await open('vocoder.onnx', true), enc = await open('text_encoder.onnx'), dp = await open('duration_predictor.onnx'); M = { name, index, dp, enc, est, voc, rate: cfg.ae.sample_rate, chunk: cfg.ae.base_chunk_size * cfg.ttl.chunk_compress_factor, dim: cfg.ttl.latent_dim * cfg.ttl.chunk_compress_factor };
}
async function style(v) { if (!styles.has(v)) { const s = await json(`/models/${M.name}/voice_styles/${v}.json`), t = x => T('float32', new Float32Array(x.data.flat(9)), x.dims); styles.set(v, { ttl: t(s.style_ttl), dp: t(s.style_dp) }); } return styles.get(v); }
const SWAP = { '–': '-', '—': '-', '‑': '-', _: ' ', '“': '"', '”': '"', '‘': "'", '’': "'", '´': "'", '`': "'", '[': ' ', ']': ' ', '|': ' ', '/': ' ', '#': ' ', '→': ' ', '←': ' ', '@': ' at ', '&': ' and ', '*': ' ' };
function clean(t, lang) {
  t = t.normalize('NFKD').replace(/\p{Extended_Pictographic}|[\u{1F1E6}-\u{1F1FF}\u200d\ufe0f\\♥☆♡©]/gu, '').replace(/[–—‑_“”‘’´`[\]|/#→←@&*]/g, c => SWAP[c]).replace(/\s+([,.!?;:'])/g, '$1').replace(/\s+/g, ' ').trim();
  if (!/[.!?;:,'")\]}…>]$/.test(t)) t += '.'; return `<${lang}>${t}</${lang}>`;
}
async function speak({ text, voice, lang = 'en', speed = 1.05, steps = 6 }) {
  const s = await style(voice), t = [...clean(text, lang)], n = t.length, ids = T('int64', BigInt64Array.from(t, c => BigInt(M.index[c.codePointAt(0)] ?? -1)), [1, n]), text_mask = T('float32', new Float32Array(n).fill(1), [1, 1, n]);
  const secs = (await M.dp.run({ text_ids: ids, style_dp: s.dp, text_mask })).duration.data[0] / speed, text_emb = (await M.enc.run({ text_ids: ids, style_ttl: s.ttl, text_mask })).text_emb, len = Math.ceil(Math.floor(secs * M.rate) / M.chunk), dims = [1, M.dim, len], mask = T('float32', new Float32Array(len).fill(1), [1, 1, len]);
  let x = T('float32', Float32Array.from({ length: M.dim * len }, () => Math.sqrt(-2 * Math.log(Math.max(1e-4, Math.random()))) * Math.cos(2 * Math.PI * Math.random())), dims);
  for (let i = 0; i < steps; i++) x = T('float32', new Float32Array((await M.est.run({ noisy_latent: x, text_emb, style_ttl: s.ttl, latent_mask: mask, text_mask, current_step: T('float32', new Float32Array([i]), [1]), total_step: T('float32', new Float32Array([steps]), [1]) })).denoised_latent.data), dims);
  const wav = new Float32Array((await M.voc.run({ latent: x })).wav_tts.data); return wav.subarray(0, Math.min(wav.length, Math.floor(secs * M.rate)));
}
let line = Promise.resolve(); // one sentence at a time
self.onmessage = ({ data: m }) => { line = line.then(() => job(m)); };
async function job(m) {
  try {
    if (m.t === 'load') { await load(m); self.postMessage({ t: 'loaded', id: m.id }); }
    if (m.t === 'speak') { const t0 = performance.now(), wav = (await speak(m)).slice(); self.postMessage({ t: 'wav', id: m.id, wav, rate: M.rate, ms: Math.round(performance.now() - t0) }, [wav.buffer]); }
  } catch (e) { self.postMessage({ t: 'error', id: m.id, message: String(e?.message || e).slice(0, 400) }); }
}
