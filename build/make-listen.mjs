// Bundles the speech-to-text helper into src/listen/out (made at build time, not kept in git).
import { build } from 'esbuild'; import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..'), out = path.join(root, 'src/listen/out'), ort = path.join(root, 'node_modules/onnxruntime-web/dist'); fs.mkdirSync(path.join(out, 'ort'), { recursive: true });
for (const f of ['worker.js', 'voice.js']) await build({ entryPoints: [path.join(root, 'src/listen', f)], outfile: path.join(out, f), bundle: true, format: 'esm', platform: 'browser', minify: true, legalComments: 'eof', conditions: ['browser'], logLevel: 'error' });
fs.copyFileSync(path.join(root, 'src/listen/page.js'), path.join(out, 'page.js')); fs.copyFileSync(path.join(root, 'src/listen/tap.js'), path.join(out, 'tap.js'));
fs.writeFileSync(path.join(out, 'index.html'), '<!doctype html><meta charset="utf-8"><title>Glide listener</title><script src="page.js"></script>');
fs.copyFileSync(path.join(ort, 'ort-wasm-simd-threaded.asyncify.mjs'), path.join(out, 'ort/ort.mjs')); fs.copyFileSync(path.join(ort, 'ort-wasm-simd-threaded.asyncify.wasm'), path.join(out, 'ort/ort.wasm'));
