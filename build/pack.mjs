// Builds the Mac app. Run: node build/pack.mjs <new folder>
import { sign } from './mac-sign.mjs'; import { makeDot } from './make-dot.mjs';
import { packager } from '@electron/packager';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
const root = path.resolve(import.meta.dirname, '..'), b = path.join(root, 'build');

execFileSync(path.join(root, 'node_modules/electron/dist/Electron.app/Contents/MacOS/Electron'), [path.join(b, 'icon.js')], { stdio: 'ignore' });
const set = path.join(b, 'icon.iconset'); fs.mkdirSync(set, { recursive: true });
for (const s of [16, 32, 128, 256, 512]) for (const k of [1, 2])
  execFileSync('sips', ['-z', s * k, s * k, path.join(b, 'icon.png'), '--out', path.join(set, `icon_${s}x${s}${k === 2 ? '@2x' : ''}.png`)].map(String), { stdio: 'ignore' });
execFileSync('iconutil', ['-c', 'icns', set, '-o', path.join(b, 'icon.icns')]);

if (!process.env.GLIDE_LISTEN) await import('./make-listen.mjs');
const [out] = await packager({
  dir: root, out: path.resolve(root, process.argv[2] || 'out/mac'), overwrite: false, ...(process.env.GLIDE_VERSION ? { appVersion: process.env.GLIDE_VERSION } : {}), name: 'Glide', platform: 'darwin', arch: 'arm64', icon: path.join(b, 'icon.icns'),
  appBundleId: 'local.glide.browser', appCopyright: 'Copyright (c) 2026 xabiper. MIT licence. Source: github.com/xabiper/glide', appCategoryType: 'public.app-category.productivity', asar: true, prune: true, quiet: true,
  extraResource: ['LICENSE', 'THIRD-PARTY-NOTICES.txt', 'node_modules/electron/dist/LICENSES.chromium.html'].map(f => path.join(root, f)),
  ignore: p => p !== '' && !/^\/(package\.json$|src($|\/)|ui($|\/)|node_modules($|\/))/.test(p) || /\.(md|map)$/.test(p),
  protocols: [{ name: 'Web page', schemes: ['http', 'https'] }],
  extendInfo: {
    NSCameraUsageDescription: 'A website you allowed wants to use the camera.', NSMicrophoneUsageDescription: 'So you can talk to Dot, or because a website you allowed wants to hear you. What you say to Dot is turned into text on this Mac.',
    NSBluetoothAlwaysUsageDescription: 'Used to sign in with a passkey from a nearby phone.', NSRequiresAquaSystemAppearance: false,
  },
});
const appPath = path.join(out, 'Glide.app');
makeDot(path.join(appPath, 'Contents/Helpers/glide-dot')); // Dot's hands, signed together with the rest
if (!sign(appPath)) console.log('Signed with a throwaway signature (no certificate here).');
execFileSync('codesign', ['--verify', '--deep', appPath]);
console.log(appPath);
