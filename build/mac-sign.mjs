// Signs the Mac app with Glide's own certificate, so macOS sees every update as the same app and keeps the permissions you gave it.
// The certificate is home-made (free). It doesn't make Apple trust Glide: that needs a paid developer account.
//   node build/mac-sign.mjs --setup     make the certificate, once. It stays outside this folder and must never be uploaded.
import { execFileSync } from 'node:child_process'; import crypto from 'node:crypto'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const NAME = 'Glide Local Signing', home = path.join(os.homedir(), 'Library/Application Support/Glide Signing'), chain = path.join(home, 'mac-signing.keychain-db'), pass = path.join(home, 'mac-signing.pass');
const run = (c, a) => execFileSync(c, a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
export const ready = () => fs.existsSync(chain) && fs.existsSync(pass);
const unlock = () => run('security', ['unlock-keychain', '-p', fs.readFileSync(pass, 'utf8'), chain]);

export function sign(app) {
  if (!ready()) { run('codesign', ['--force', '--deep', '-s', '-', app]); return false; } // anyone else building Glide: a throwaway signature
  unlock();
  // codesign only finds certificates in keychains macOS is looking at, so ours is added for a moment and then taken off the list again.
  const list = () => run('security', ['list-keychains', '-d', 'user']).split('\n').map(l => l.trim().replace(/^"|"$/g, '')).filter(Boolean), before = list().filter(k => k !== chain);
  const id = run('security', ['find-certificate', '-c', NAME, '-Z', chain]).match(/SHA-1 hash: ([0-9A-F]{40})/)[1];
  try { run('security', ['list-keychains', '-d', 'user', '-s', ...before, chain]); run('codesign', ['--force', '--deep', '--timestamp=none', '-s', id, '--keychain', chain, app]); }
  finally { run('security', ['list-keychains', '-d', 'user', '-s', ...before]); run('security', ['lock-keychain', chain]); }
  return true;
}

if (process.argv[2] === '--setup' && import.meta.filename === process.argv[1]) {
  if (ready()) { console.log('Already set up.'); process.exit(0); }
  fs.mkdirSync(home, { recursive: true, mode: 0o700 }); const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'glide-sign-')), f = n => path.join(tmp, n), once = crypto.randomBytes(18).toString('hex'), pw = crypto.randomBytes(24).toString('hex');
  try {
    fs.writeFileSync(f('cfg'), `[req]\ndistinguished_name=dn\nx509_extensions=v3\nprompt=no\n[dn]\nCN=${NAME}\n[v3]\nkeyUsage=critical,digitalSignature\nextendedKeyUsage=critical,codeSigning\nbasicConstraints=critical,CA:false\n`);
    run('/usr/bin/openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-sha256', '-nodes', '-keyout', f('k'), '-out', f('c'), '-days', '7300', '-config', f('cfg')]);
    run('/usr/bin/openssl', ['pkcs12', '-export', '-inkey', f('k'), '-in', f('c'), '-out', f('p'), '-passout', 'pass:' + once, '-name', NAME]);
    run('security', ['create-keychain', '-p', pw, chain]); run('security', ['unlock-keychain', '-p', pw, chain]);
    run('security', ['import', f('p'), '-k', chain, '-f', 'pkcs12', '-P', once, '-T', '/usr/bin/codesign']);
    run('security', ['set-key-partition-list', '-S', 'apple-tool:,apple:', '-s', '-k', pw, chain]); // lets codesign use it without asking
    run('security', ['lock-keychain', chain]); fs.writeFileSync(pass, pw, { mode: 0o600 }); /* last: it marks the setup as complete */ console.log('Done. Back up this folder somewhere safe:', home);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
