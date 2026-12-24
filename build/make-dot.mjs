// Builds Dot's hands. The results are not kept in git.
//   node build/make-dot.mjs          for this computer: native/out/glide-dot (Mac, needs Apple's command line tools) or native/out/win/glide-dot.exe
//   node build/make-dot.mjs win      the Windows one, which a Mac can build too (needs the .NET SDK, https://dotnet.microsoft.com)
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..');
export function makeDot(to = path.join(root, 'native/out/glide-dot')) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  execFileSync('swiftc', ['-O', '-swift-version', '5', '-target', 'arm64-apple-macos13.0', '-o', to, path.join(root, 'native/dot.swift')], { stdio: ['ignore', 'inherit', 'inherit'] }); return to;
}
export function makeDotWin() {
  const own = path.join(os.homedir(), '.dotnet', process.platform === 'win32' ? 'dotnet.exe' : 'dotnet'), dotnet = fs.existsSync(own) ? own : 'dotnet', out = path.join(root, 'native/out'), work = fs.mkdtempSync(path.join(os.tmpdir(), 'glide-dot-')); fs.mkdirSync(path.join(out, 'win'), { recursive: true });
  for (const f of ['dot.cs', 'app.manifest', 'glide-dot.csproj']) fs.copyFileSync(path.join(root, 'native/win', f), path.join(work, f)); // built away from the project, so nothing is left behind in it
  try { execFileSync(dotnet, ['build', '-c', 'Release', '-o', path.join(work, 'done'), '--nologo', '-v', 'quiet'], { cwd: work, stdio: ['ignore', 'inherit', 'inherit'], env: { ...process.env, DOTNET_CLI_TELEMETRY_OPTOUT: '1', DOTNET_NOLOGO: '1' } }); fs.copyFileSync(path.join(work, 'done/glide-dot.exe'), path.join(out, 'win/glide-dot.exe')); } finally { fs.rmSync(work, { recursive: true, force: true }); } return path.join(out, 'win/glide-dot.exe');
}
if (process.argv[1] === import.meta.filename) console.log(process.argv[2] === 'win' || process.platform === 'win32' ? makeDotWin() : makeDot());
