// Dot's looks: every one can be worn, keeps its face and its moods, and stays inside Dot's own window.
const D = require('../src/dot'), fs = require('fs');
module.exports = async ({ js, ok, wait, shot }) => {
  const X = D.test, until = async (f, ms = 9000) => { for (let i = 0; i < ms / 50; i++) { if (await f()) return true; await wait(50); } return false; }, ui = c => X.win.webContents.executeJavaScript(c), keep = process.env.GLIDE_LOOKS;
  await wait(2500); await js(`(S.settings.intro=false,prefs('Dot'))`); await wait(600); await js(`($('#prefs [aria-label="Dot"]').click(),1)`); await until(() => D.up && X.state().at, 20000); await wait(1300);
  const names = Object.keys(D.LOOKS); await js(`(prefs('Dot'),1)`); await wait(500); ok('starts as the classic one', await ui('document.body.dataset.l') === 'dot' && (await D.info()).look === 'dot'); ok('a picture of each to pick from', await js(`$$('#prefs .dl svg').length`) === names.length); await shot('pick');
  ok('Settings fits on the screen', await js(`(()=>{const p=$('#prefs').getBoundingClientRect(),l=[...$$('#prefs .dl')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.textContent);return p.top>=0&&p.bottom<=innerHeight&&!l.length||JSON.stringify([p.top,p.bottom,innerHeight,l])})()`) === true);
  await js(`([...$$('#prefs .dl')].find(b=>/Robot/.test(b.textContent)).click(),1)`); ok('Settings shows it at once', await js(`$('#prefs .dl.on')?.textContent`) === 'Robot'); ok('a click changes it', await until(async () => await ui('document.body.dataset.l') === 'robot')); await wait(600); ok('and Settings still says so', await js(`$('#prefs .dl.on')?.textContent`) === 'Robot'); ok('and it is remembered', X.set.look === 'robot');

  const bad = [], running = `document.getAnimations().filter(a=>a.playState==='running').map(a=>a.animationName||a.transitionProperty).join()`;
  const outside = `[...document.querySelectorAll('.skin *,.trim *,.eyes b,.mouth')].filter(e=>getComputedStyle(e).display!=='none'&&!e.closest('defs')).map(e=>e.getBoundingClientRect()).filter(r=>r.width&&(r.left<146||r.right>234||r.top<0||r.bottom>90)).map(r=>[r.left,r.top,r.right,r.bottom].map(Math.round).join())`;
  for (const k of names) {
    await D.look(k); await wait(850); await until(async () => !await ui(running), 3000); await ui(`(feel('idle'),feel('happy'),1)`); const out = new Set(); for (let i = 0; i < 22; i++) { (await ui(outside)).forEach(o => out.add(o)); await wait(30); }
    const r = await ui(`({l:document.body.dataset.l,out:${JSON.stringify([...out])},eyes:[...document.querySelectorAll('.eyes b')].filter(e=>e.offsetWidth).length})`);
    if (r.l !== k || r.out.length || r.eyes !== (k === 'monster' ? 1 : 2)) bad.push([k, r]);
    if (keep) for (const m of ['idle', 'listen', 'think', 'work', 'ask', 'happy', 'oops', 'sleep']) { await ui(`(feel('${m}'),1)`); await wait(330); fs.writeFileSync(`${keep}/${String(names.indexOf(k)).padStart(2, '0')}-${m}.png`, (await X.win.webContents.capturePage({ x: 140, y: 0, width: 100, height: 92 })).toPNG()); }
    await ui(`(feel('idle'),document.querySelector('#dot').classList.remove('blink'),1)`); if (!await until(async () => !await ui(running), 3000)) bad.push([k, 'moves while idle', await ui(running)]);
  }
  ok('every look fits, has its eyes and rests when idle' + (bad.length ? ' ' + JSON.stringify(bad) : ''), !bad.length);

  X.begin('RUN ' + JSON.stringify([['dress', { as: 'Cat' }]])); await wait(200); await until(() => !X.state().job, 15000); ok('it can change its own look', await ui('document.body.dataset.l') === 'cat' && X.set.look === 'cat');
  ok('a made-up look changes nothing', await js(`glide.dot('look','constructor')`) === null && X.set.look === 'cat');
  await D.turn(false); await wait(400); await D.turn(true); await until(() => D.up && X.state().at, 20000); await wait(600); ok('and still looks like that after it was off', await ui('document.body.dataset.l') === 'cat'); await D.turn(false);
};
