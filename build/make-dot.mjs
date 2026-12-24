// Builds Dot's hands for the Mac (native/dot.swift). Needs Apple's command line tools. The result is not kept in git.
//   node build/make-dot.mjs [file to write]     normally native/out/glide-dot
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..');
export function makeDot(to = path.join(root, 'native/out/glide-dot')) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  execFileSync('swiftc', ['-O', '-swift-version', '5', '-target', 'arm64-apple-macos13.0', '-o', to, path.join(root, 'native/dot.swift')], { stdio: ['ignore', 'inherit', 'inherit'] }); return to;
}
if (process.argv[1] === import.meta.filename) console.log(makeDot(process.argv[2] ? path.resolve(process.argv[2]) : undefined));
