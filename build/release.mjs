// Builds, signs and (with --publish) releases Glide.   node build/release.mjs [--publish] [--only=mac|win] ["what changed"]
// The signing key lives outside this folder and must never be committed or uploaded.
import { spawn, execFileSync } from 'node:child_process';
import crypto from 'node:crypto'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..'), args = process.argv.slice(2), publish = args.includes('--publish');
const only = args.find(a => a.startsWith('--only='))?.slice(7), notes = args.find(a => !a.startsWith('--')) || 'Improvements and fixes';
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'))), V = process.env.GLIDE_VERSION || pkg.version, tag = 'v' + V;
const out = path.resolve(process.env.GLIDE_OUT || path.join(root, 'out', `${V}-${Date.now().toString(36)}`)), ship = path.join(out, 'ship'); fs.mkdirSync(ship, { recursive: true });
const keyFile = process.env.GLIDE_KEY || path.join(os.homedir(), 'Library/Application Support/Glide Signing/update-key.pem');
const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8' }).trim(), gh = (...a) => execFileSync('gh', a, { cwd: root, encoding: 'utf8' }).trim();
const sh = (cmd, a, env = {}) => new Promise((res, rej) => { const p = spawn(cmd, a, { cwd: root, env: { ...process.env, ...env }, shell: process.platform === 'win32' }); let log = ''; for (const s of [p.stdout, p.stderr]) s.on('data', d => { log += d; }); p.on('close', c => c ? rej(new Error(log.slice(-3000))) : res(log)); });

if (publish) {
  if (V !== pkg.version || only) throw new Error('publish needs both builds and the version from package.json');
  if (!(await import('./mac-sign.mjs')).ready()) throw new Error('the Mac certificate is missing, so people would lose their permissions. See build/mac-sign.mjs');
  if (git('status', '--porcelain')) throw new Error('commit your changes first');
  git('fetch', '--quiet', 'origin'); if (git('rev-parse', 'HEAD') !== git('rev-parse', '@{u}')) throw new Error('push your commits first');
  if (git('ls-remote', '--tags', 'origin', tag)) throw new Error(`${tag} already exists, raise the version in package.json`);
}
const files = {}, add = (target, name) => { const b = fs.readFileSync(path.join(ship, name)); files[target] = { name, size: b.length, sha512: crypto.createHash('sha512').update(b).digest('hex') }; };
// How Google knows this app, for signing in to a Glide account. It isn't secret in an app people can open, but it doesn't belong in the repository either. Without it that page stays hidden.
const google = path.join(os.homedir(), 'Library/Application Support/Glide Signing/google.json'); if (fs.existsSync(google)) { const { id, secret } = JSON.parse(fs.readFileSync(google)); fs.writeFileSync(path.join(root, 'src/google.json'), JSON.stringify({ id, secret })); } else console.log('No google.json: Glide accounts stay hidden in this build.');
await import('./make-listen.mjs'); process.env.GLIDE_LISTEN = 'done'; // once, before both builds copy it
const mac = async () => { const o = path.join(out, 'mac'); await sh('node', ['build/pack.mjs', o]); await sh('ditto', ['-c', '-k', '--keepParent', path.join(o, 'Glide-darwin-arm64/Glide.app'), path.join(ship, 'Glide-Mac.zip')]); add('darwin-arm64', 'Glide-Mac.zip');
  // The Mac installer: open it and drag Glide onto Applications. Updates keep using the zip.
  const disk = path.join(out, 'disk'), dmg = path.join(ship, 'Glide-Mac.dmg'); fs.mkdirSync(disk); await sh('ditto', [path.join(o, 'Glide-darwin-arm64/Glide.app'), path.join(disk, 'Glide.app')]); fs.symlinkSync('/Applications', path.join(disk, 'Applications')); await sh('hdiutil', ['create', '-volname', 'Glide', '-srcfolder', disk, '-fs', 'HFS+', '-format', 'UDZO', dmg]); await sh('hdiutil', ['verify', dmg]); };
const win = async () => { const o = path.join(out, 'win'); (await import('./make-dot.mjs')).makeDotWin(); await sh(process.platform === 'win32' ? 'npx' : 'node_modules/.bin/electron-builder', [...(process.platform === 'win32' ? ['electron-builder'] : []), '--win', '--x64', '--config', 'build/builder.cjs', ...(V !== pkg.version ? [`--config.extraMetadata.version=${V}`] : [])], { GLIDE_OUT: o }); fs.copyFileSync(path.join(o, 'Glide-Setup.exe'), path.join(ship, 'Glide-Setup.exe')); add('win32-x64', 'Glide-Setup.exe'); };
await Promise.all([only !== 'win' && mac(), only !== 'mac' && win()]);

const payload = JSON.stringify({ version: V, notes, date: new Date().toISOString().slice(0, 10), files });
const sig = crypto.sign(null, Buffer.from(payload), crypto.createPrivateKey(fs.readFileSync(keyFile))).toString('base64');
const pub = crypto.createPublicKey({ key: Buffer.from(JSON.parse(fs.readFileSync(path.join(root, 'src/update-key.pub.json'))).key, 'base64'), format: 'der', type: 'spki' });
if (!crypto.verify(null, Buffer.from(payload), pub, Buffer.from(sig, 'base64'))) throw new Error('signing key does not match the one inside Glide');
fs.writeFileSync(path.join(ship, 'latest.json'), JSON.stringify({ payload, sig }));
for (const f of fs.readdirSync(ship)) console.log(f, (fs.statSync(path.join(ship, f)).size / 1e6).toFixed(1) + ' MB');
console.log(ship);
if (publish) { // a draft first, so nobody sees a half-uploaded release
  gh('release', 'create', tag, ...fs.readdirSync(ship).map(f => path.join(ship, f)), '--draft', '--title', `Glide ${V}`, '--notes', notes, '--target', git('rev-parse', 'HEAD'));
  gh('release', 'edit', tag, '--draft=false', '--latest'); console.log('published', tag);
}
