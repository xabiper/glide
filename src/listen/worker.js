// Speech to text, on this computer. Runs Whisper in its own thread; nothing here can reach the internet.
import { env, AutoProcessor, AutoTokenizer, AutoModelForAudioClassification, WhisperForConditionalGeneration, Tensor } from '@huggingface/transformers';
env.allowRemoteModels = false; env.allowLocalModels = true; env.localModelPath = '/models/'; env.useBrowserCache = false; env.useWasmCache = false;
env.backends.onnx.wasm.wasmPaths = { mjs: new URL('/ort/ort.mjs', self.location.origin).href, wasm: new URL('/ort/ort.wasm', self.location.origin).href };
let model, tok, proc, langs, votes = new Map(), lang = null;
async function load({ name, device, dtype, threads, opt }) {
  env.backends.onnx.wasm.numThreads = threads; env.backends.onnx.wasm.proxy = false;
  [proc, tok, model] = await Promise.all([AutoProcessor.from_pretrained(name), AutoTokenizer.from_pretrained(name), WhisperForConditionalGeneration.from_pretrained(name, { device, dtype, ...(opt ? { session_options: opt } : {}) })]);
  langs = Object.entries(model.generation_config.lang_to_id).map(([k, id]) => [k.slice(2, -2), id]);
}
// Which language is it? Ask the model for its first guess, and stop asking once a few pieces agree.
async function detect(input_features) {
  if (lang) return lang; const { logits } = await model({ input_features, decoder_input_ids: new Tensor('int64', [50258n], [1, 1]) }), d = logits.data; let best = 'en', top = -Infinity;
  for (const [k, id] of langs) if (d[id] > top) { top = d[id]; best = k; } const n = (votes.get(best) || 0) + 1; votes.set(best, n); if (n >= 3) lang = best; return best;
}
// hint: words that were said just before, as far as the model knows. That is how it learns to expect a name.
async function hear(audio, hint) {
  const { input_features } = await proc(audio), language = await detect(input_features), secs = audio.length / 16000, max_new_tokens = Math.min(400, Math.ceil(secs * 9) + 24); let first = null;
  if (hint) { const g = model.generation_config, id = t => tok.convert_tokens_to_ids ? tok.convert_tokens_to_ids([t])[0] : tok.model.tokens_to_ids.get(t); first = [id('<|startofprev|>'), ...tok.encode(' ' + hint, { add_special_tokens: false }), g.decoder_start_token_id, g.lang_to_id[`<|${language}|>`], g.task_to_id.transcribe, g.no_timestamps_token_id]; }
  const out = await model.generate({ input_features, max_new_tokens, no_repeat_ngram_size: 6, ...(first ? { decoder_input_ids: new Tensor('int64', first.map(BigInt), [1, first.length]) } : { language, task: 'transcribe' }) }), ids = first ? out.slice(null, [first.length, null]) : out;
  return { text: tok.batch_decode(ids, { skip_special_tokens: true })[0].trim(), language };
}
// What kind of sound is it? A second, small model that knows laughs, groans, sighs, music and 500 other sounds.
let ear, earProc; async function loadTags({ name, device, dtype, opt }) { [earProc, ear] = await Promise.all([AutoProcessor.from_pretrained(name), AutoModelForAudioClassification.from_pretrained(name, { device, dtype, ...(opt ? { session_options: opt } : {}) })]); }
async function tag(audio) { const { logits } = await ear(await earProc(audio)), d = logits.data, l = ear.config.id2label; return [...d].map((v, i) => [l[i], 1 / (1 + Math.exp(-v))]).sort((a, b) => b[1] - a[1]).slice(0, 12); }
let line = Promise.resolve(); // one piece at a time
self.onmessage = ({ data: m }) => { line = line.then(() => job(m)); };
async function job(m) {
  try { if (m.t === 'load') { await load(m); self.postMessage({ t: 'loaded' }); } if (m.t === 'loadTags') { await loadTags(m); self.postMessage({ t: 'loaded', id: m.id }); } if (m.t === 'tag') { const t0 = performance.now(), tags = await tag(m.audio); self.postMessage({ t: 'tags', id: m.id, tags, ms: Math.round(performance.now() - t0) }); } if (m.t === 'hear') { const t0 = performance.now(), r = await hear(m.audio, m.hint); self.postMessage({ t: 'text', id: m.id, ...r, ms: Math.round(performance.now() - t0) }); } }
  catch (e) { self.postMessage({ t: 'error', id: m.id, message: String(e?.message || e).slice(0, 400) }); }
}
