// Runs step files side by side, each in a fresh profile, muted.   node test/all.mjs [names…]
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module';
const root = path.resolve(import.meta.dirname, '..'), electron = createRequire(import.meta.url)('electron'), LIMIT = +process.env.LIMIT || 80;
const names = process.argv.slice(2).length ? process.argv.slice(2) : ['core', 'core2', 'foot', 'away', 'ov', 'priv', 'incog', 'leave', 'quit', 'worlds', 'themes', 'fx', 'pill', 'ai', 'ai2', 'duo', 'duo2', 'effort', 'who', 'drag', 'drag2', 'scroll', 'docs', 'docs2', 'office', 'nap', 'skins', 'glass', 'glass2', 'glass3', 'choose', 'radio', 'stay', 'hands', 'pics', 'clip', 'accounts', 'vault', 'sounds', 'focus', 'timers', 'snip', 'playing', 'music', 'mini', 'songtab', 'ytacct', 'notes', 'notes2', ...(process.env.TALK ? ['hear'] : [])];
const run = process.env.RUN || path.join(os.tmpdir(), 'glide-t-' + Date.now()); let bad = 0;
// An app that never says a word didn't start, which happens now and then on a busy test machine. It gets one more try, and that is reported.
const run1 = (n, again) => new Promise(done => {
  const d = path.join(run, n); fs.mkdirSync(path.join(d, 'dl'), { recursive: true }); let log = '';
  const p = spawn(electron, ['.', ...(process.env.DENSITY ? ['--force-device-scale-factor=' + process.env.DENSITY] : [])], // DENSITY=1 is what most Windows screens have
     { cwd: root, env: { ...process.env, GLIDE_CLAUDE: process.env.REAL_CLAUDE ? '' : path.join(root, 'test/fake-claude.js'), GLIDE_CODEX: process.env.REAL_CODEX || (/^(duo|effort|who|pics)/.test(n) ? path.join(root, 'test/fake-codex.js') : ''), ...(/^(hear|probe)/.test(n) ? { GLIDE_HEAR: '1' } : {}), GLIDE_TEST: path.join(root, 'test/drive.js'), STEPS: path.join(root, 'test', n + '.js'), GLIDE_DATA: path.join(d, 'data'), GLIDE_DOWNLOADS: path.join(d, 'dl'), OUT: path.join(d, 'shots') } });
  for (const s of [p.stdout, p.stderr]) s.on('data', b => { log += b; }); const t = setTimeout(() => { log += '\nTIMED OUT\n'; p.kill('SIGKILL'); }, LIMIT * 1000);
  p.on('close', () => { clearTimeout(t); if (!again && !/^(ok |FAIL|THREW)/m.test(log) && /TIMED OUT/.test(log)) { console.log(`-- ${n}: never started, trying once more`); return done(run1(n, true)); } fs.writeFileSync(path.join(d, 'log.txt'), log); const m = log.match(/(\d+)\/(\d+) passed/), good = m && m[1] === m[2] && !/THREW|TIMED OUT/.test(log); if (!good) bad++; console.log(`== ${n}: ${m ? m[0] : 'no result'}`); console.log(log.split('\n').filter(l => /^(FAIL|THREW|TIMED|console:|error:|warning:|\s+at |.* fps)/.test(l) && !/console: clean/.test(l)).join('\n')); done(); });
});
await Promise.all(names.map(n => run1(n)));
console.log('shots:', run); process.exit(bad ? 1 : 0);
