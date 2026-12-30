// Runs step files side by side, each in a fresh profile, muted.   node test/all.mjs [names…]
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module';
const root = path.resolve(import.meta.dirname, '..'), electron = createRequire(import.meta.url)('electron'), LIMIT = +process.env.LIMIT || 80;
const names = process.argv.slice(2).length ? process.argv.slice(2) : ['core', 'core2', 'foot', 'away', 'ov', 'priv', 'incog', 'leave', 'full', 'clicks', 'clickreal', 'quit', 'worlds', 'themes', 'fx', 'pill', 'ai', 'ai2', 'duo', 'duo2', 'effort', 'who', 'helpmodes', 'drag', 'drag2', 'scroll', 'docs', 'docs2', 'office', 'nap', 'smooth', 'smooth2', 'games', 'games2', 'cheats', 'cheats2', 'cheats3', 'cheats4', 'cheats5', 'cheats6', 'cheats7', 'cheats8', 'cheats9', 'pepper', 'skins', 'glass', 'glass2', 'glass3', 'choose', 'mics', 'radio', 'stay', 'hands', 'pics', 'clip', 'accounts', 'account', 'vault', 'sounds', 'focus', 'timers', 'dot', 'dotears', 'dotvoice', 'dotlooks', 'dotmodes', 'dottalk', 'snip', 'playing', 'music', 'mini', 'songtab', 'ytacct', 'notes', 'notes2', ...(process.env.TALK ? ['hear'] : [])];
const run = process.env.RUN || path.join(os.tmpdir(), 'glide-t-' + Date.now()); const failed = [];
// An app that never says a word didn't start, which happens now and then on a busy test machine. It gets one more try, and that is reported.
const run1 = (n, again, name = n) => new Promise(done => {
  const d = path.join(run, name); fs.mkdirSync(path.join(d, 'dl'), { recursive: true }); let log = '';
  const p = spawn(electron, ['.', ...(process.env.DENSITY ? ['--force-device-scale-factor=' + process.env.DENSITY] : [])], // DENSITY=1 is what most Windows screens have
     { cwd: root, env: { ...process.env, GLIDE_CLAUDE: process.env.REAL_CLAUDE ? '' : path.join(root, 'test/fake-claude.js'), GLIDE_CODEX: process.env.REAL_CODEX || (/^(duo|effort|who|pics)/.test(n) ? path.join(root, 'test/fake-codex.js') : ''), ...(/^(hear|probe)/.test(n) ? { GLIDE_HEAR: '1' } : {}), ...(/^(full|clickreal)$/.test(n) ? { GLIDE_WINDOW: '1' } : {}), ...(/^(dot|probe_(panel|dot))/.test(n) ? { GLIDE_DOT_HAND: path.join(root, n === 'dotwin' ? 'native/out/win/glide-dot.exe' : n === 'dotmac' ? 'native/out/glide-dot' : 'test/fake-hand.js'), GLIDE_DOT_MIC: '1' } : {}), GLIDE_TEST: path.join(root, 'test/drive.js'), STEPS: path.join(root, 'test', n + '.js'), GLIDE_DATA: path.join(d, 'data'), GLIDE_DOWNLOADS: path.join(d, 'dl'), OUT: path.join(d, 'shots') } });
  for (const s of [p.stdout, p.stderr]) s.on('data', b => { log += b; }); const t = setTimeout(() => { log += '\nTIMED OUT\n'; p.kill('SIGKILL'); }, LIMIT * 1000);
  p.on('close', () => { clearTimeout(t); if (!again && !/^(ok |FAIL|THREW)/m.test(log) && /TIMED OUT/.test(log)) { console.log(`-- ${n}: never started, trying once more`); return done(run1(n, true)); } fs.writeFileSync(path.join(d, 'log.txt'), log); const m = log.match(/(\d+)\/(\d+) passed/), good = m && m[1] === m[2] && !/THREW|TIMED OUT/.test(log); if (!good) failed.push(n); console.log(`== ${n}: ${m ? m[0] : 'no result'}`); console.log(log.split('\n').filter(l => /^(FAIL|THREW|TIMED|console:|error:|warning:|\s+at |.* fps)/.test(l) && !/console: clean/.test(l)).join('\n')); done(); });
});
await Promise.all(names.map(n => run1(n)));
// Side by side on a slow computer the timing can be off. What failed gets one more try by itself, and that is always reported. A real mistake fails again.
let bad = 0; for (const n of failed.splice(0)) {
  if (n === 'hear' || process.env.ONCE) { bad++; continue; } console.log(`-- ${n}: once more, alone`);
  await run1(n, true, n + '-again'); /* in a folder of its own, with nothing left from the first time */ if (failed.length) { failed.length = 0; bad++; } else console.log(`-- ${n}: passed the second time`);
}
console.log('shots:', run); process.exit(bad ? 1 : 0);
