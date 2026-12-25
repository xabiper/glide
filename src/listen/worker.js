// Speech to text, on this computer. Runs Whisper in its own thread; nothing here can reach the internet.
import * as ort from 'onnxruntime-web';
import { env, AutoProcessor, AutoTokenizer, AutoModelForAudioClassification, WhisperForConditionalGeneration, Tensor } from '@huggingface/transformers';
env.allowRemoteModels = false; env.allowLocalModels = true; env.localModelPath = '/models/'; env.useBrowserCache = false; env.useWasmCache = false;
ort.env.wasm.wasmPaths = env.backends.onnx.wasm.wasmPaths = { mjs: new URL('/ort/ort.mjs', self.location.origin).href, wasm: new URL('/ort/ort.wasm', self.location.origin).href };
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
// The sharper ears: NVIDIA's Parakeet, much better at people just talking. Sound to pictures of sound, the encoder, then one small step for every word piece.
let P = null; const F32 = (d, s) => new ort.Tensor('float32', d, s), I32 = (d, s) => new ort.Tensor('int32', d, s), I64 = v => new ort.Tensor('int64', [BigInt(v)], [1]);
async function loadParakeet({ name, threads }) {
  ort.env.wasm.numThreads = threads; const at = `/models/${name}/`, open = async f => ort.InferenceSession.create(new Uint8Array(await (await fetch(at + f)).arrayBuffer()), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
  const enc = await open('encoder-model.int8.onnx'), dec = await open('decoder_joint-model.int8.onnx'), pre = await open('nemo128.onnx'), words = (await (await fetch(at + 'vocab.txt')).text()).split('\n').filter(Boolean).map(l => l.slice(0, l.lastIndexOf(' '))); P = { enc, dec, pre, words, blank: words.indexOf('<blk>') };
}
async function parakeet(a) {
  const f = await P.pre.run({ waveforms: F32(a, [1, a.length]), waveforms_lens: I64(a.length) }), e = await P.enc.run({ audio_signal: f.features, length: f.features_lens }), [, D, T] = e.outputs.dims, x = e.outputs.data, L = Number(e.encoded_lengths.data[0]), n = P.words.length, zero = () => F32(new Float32Array(1280), [2, 1, 640]);
  let s1 = zero(), s2 = zero(), last = P.blank, same = 0; const out = [], now = new Float32Array(D);
  for (let i = 0; i < L;) {
    for (let d = 0; d < D; d++) now[d] = x[d * T + i]; const o = await P.dec.run({ encoder_outputs: F32(now, [1, D, 1]), targets: I32([last], [1, 1]), target_length: I32([1], [1]), input_states_1: s1, input_states_2: s2 }), y = o.outputs.data; let m = 0, go = 0; for (let j = 1; j < n; j++) if (y[j] > y[m]) m = j; for (let j = 1; j < y.length - n; j++) if (y[n + j] > y[n + go]) go = j;
    if (m !== P.blank) { out.push(m); last = m; s1 = o.output_states_1; s2 = o.output_states_2; same++; } if (!go && (m === P.blank || same > 9)) go = 1; if (go) same = 0; i += go;
  }
  return { text: out.map(i => P.words[i]).filter(w => !/^<.*>$/.test(w)).join('').replace(/\u2581/g, ' ').trim(), language: '' };
}
let line = Promise.resolve(); // one piece at a time
self.onmessage = ({ data: m }) => { line = line.then(() => job(m)); };
async function job(m) {
  try { if (m.t === 'load') { await (m.parakeet ? loadParakeet(m) : load(m)); self.postMessage({ t: 'loaded' }); } if (m.t === 'loadTags') { await loadTags(m); self.postMessage({ t: 'loaded', id: m.id }); } if (m.t === 'tag') { const t0 = performance.now(), tags = await tag(m.audio); self.postMessage({ t: 'tags', id: m.id, tags, ms: Math.round(performance.now() - t0) }); } if (m.t === 'hear') { const t0 = performance.now(), r = await (P ? parakeet(m.audio) : hear(m.audio, m.hint)); self.postMessage({ t: 'text', id: m.id, ...r, ms: Math.round(performance.now() - t0) }); } }
  catch (e) { self.postMessage({ t: 'error', id: m.id, message: String(e?.message || e).slice(0, 400) }); }
}
