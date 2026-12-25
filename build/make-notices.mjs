// Writes THIRD-PARTY-NOTICES.txt: the licences of everything Glide ships with.   node build/make-notices.mjs
import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..'), nm = path.join(root, 'node_modules');
const lock = JSON.parse(fs.readFileSync(path.join(root, 'package-lock.json'))).packages;
// Everything installed for real use, plus what gets built into the interface and the listening helper.
const shipped = Object.keys(lock).filter(k => k && !lock[k].dev).map(k => k.replace(/^node_modules\//, ''));
const built = ['lucide-static', '@huggingface/transformers', '@huggingface/jinja', 'onnxruntime-web', 'onnxruntime-common', 'electron'];
const MIT = who => `MIT License\n\n${who}\n\n` + fs.readFileSync(path.join(root, 'LICENSE'), 'utf8').split('\n').slice(4).join('\n');
const NO_FILE = { 'onnxruntime-web': MIT('Copyright (c) Microsoft Corporation'), 'onnxruntime-common': MIT('Copyright (c) Microsoft Corporation') };
const parts = [...new Set([...shipped, ...built])].sort().map(name => {
  const dir = path.join(nm, name), p = JSON.parse(fs.readFileSync(path.join(dir, 'package.json')));
  const file = fs.readdirSync(dir).find(f => /^licen[cs]e/i.test(f)), text = file ? fs.readFileSync(path.join(dir, file), 'utf8') : NO_FILE[name];
  if (!text) throw new Error('no licence text for ' + name);
  const source = String(p.repository?.url || p.repository || p.homepage || '').replace(/^git\+/, '').replace(/^git:/, 'https:').replace(/^ssh:\/\/git@/, 'https://').replace(/\.git$/, '');
  return { title: `${name} ${p.version}  (${p.license})\nSource: ${source || 'https://www.npmjs.com/package/' + name}`, text: text.trim().replace(/\r/g, '') };
});
parts.push({ title: 'Supertonic web example  (MIT), which src/listen/voice.js follows\nSource: https://github.com/supertone-inc/supertonic', text: `MIT License

Copyright (c) 2025 Supertone Inc.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.` });
// Packages that share the same licence text are listed together.
const groups = new Map(); for (const p of parts) groups.set(p.text, [...(groups.get(p.text) || []), p.title]);
const line = '='.repeat(78);
fs.writeFileSync(path.join(root, 'THIRD-PARTY-NOTICES.txt'), [
  'Glide is made with the open source software below. Glide itself is under the MIT licence (see LICENSE).',
  'Chromium, which comes with Electron, has its own list: LICENSES.chromium.html, inside the installed app.',
  'More about what is inside ONNX Runtime: https://github.com/microsoft/onnxruntime/blob/main/ThirdPartyNotices.txt',
  'Keyboard sounds from Mechvibes (https://mechvibes.com), by Hai Nguyen, under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Changed: cut into presses and releases, and evened out. The other sounds and the photos are CC0. Who made each one is in ui/media/CREDITS.txt.',
  'The speech model (Whisper base by OpenAI, Apache-2.0) is not included. Glide downloads it the first time Notes or Dot has to listen.',
  'Dot’s sharper hearing and its voices are not included either. Glide downloads them when someone asks for them in Settings: Parakeet TDT 0.6b v3 by NVIDIA (CC BY 4.0, https://huggingface.co/nvidia/parakeet-tdt-0.6b-v3, converted to ONNX and made smaller by istupakov), the Audio Spectrogram Transformer by MIT (BSD-3-Clause), and Supertonic 3 by Supertone (code MIT, model BigScience Open RAIL-M, whose use restrictions apply to everyone who uses the voices: https://huggingface.co/Supertone/supertonic-3/blob/main/LICENSE).',
  ...[...groups].map(([text, titles]) => `${line}\n${titles.join('\n')}\n${line}\n\n${text}`),
].join('\n\n') + '\n');
console.log(parts.length, 'packages,', groups.size, 'licence texts');
