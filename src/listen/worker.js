// Speech to text, on this computer. Runs Whisper in its own thread; nothing here can reach the internet.
import { env, AutoProcessor, AutoTokenizer, WhisperForConditionalGeneration, Tensor } from '@huggingface/transformers';
env.allowRemoteModels = false; env.allowLocalModels = true; env.localModelPath = '/models/'; env.useBrowserCache = false; env.useWasmCache = false;
env.backends.onnx.wasm.wasmPaths = { mjs: new URL('/ort/ort.mjs', self.location.origin).href, wasm: new URL('/ort/ort.wasm', self.location.origin).href };
let model, tok, proc, langs, votes = new Map(), lang = null;
async function load({ name, device, dtype, threads }) {
  env.backends.onnx.wasm.numThreads = threads; env.backends.onnx.wasm.proxy = false;
  [proc, tok, model] = await Promise.all([AutoProcessor.from_pretrained(name), AutoTokenizer.from_pretrained(name), WhisperForConditionalGeneration.from_pretrained(name, { device, dtype })]);
  langs = Object.entries(model.generation_config.lang_to_id).map(([k, id]) => [k.slice(2, -2), id]);
}
// Which language is it? Ask the model for its first guess, and stop asking once a few pieces agree.
async function detect(input_features) {
  if (lang) return lang; const { logits } = await model({ input_features, decoder_input_ids: new Tensor('int64', [50258n], [1, 1]) }), d = logits.data; let best = 'en', top = -Infinity;
  for (const [k, id] of langs) if (d[id] > top) { top = d[id]; best = k; } const n = (votes.get(best) || 0) + 1; votes.set(best, n); if (n >= 3) lang = best; return best;
}
async function hear(audio) {
  const { input_features } = await proc(audio), language = await detect(input_features), secs = audio.length / 16000;
  const out = await model.generate({ input_features, language, task: 'transcribe', max_new_tokens: Math.min(440, Math.ceil(secs * 9) + 24), no_repeat_ngram_size: 6 });
  return { text: tok.batch_decode(out, { skip_special_tokens: true })[0].trim(), language };
}
let line = Promise.resolve(); // one piece at a time
self.onmessage = ({ data: m }) => { line = line.then(() => job(m)); };
async function job(m) {
  try { if (m.t === 'load') { await load(m); self.postMessage({ t: 'loaded' }); } if (m.t === 'hear') { const t0 = performance.now(), r = await hear(m.audio); self.postMessage({ t: 'text', id: m.id, ...r, ms: Math.round(performance.now() - t0) }); } }
  catch (e) { self.postMessage({ t: 'error', id: m.id, message: String(e?.message || e).slice(0, 400) }); }
}
