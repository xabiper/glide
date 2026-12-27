// When Dot listens: only after a click, when someone says its name, or always. With a pretend microphone, so nothing here ever opens a real one.
const D = require('../src/dot'), listen = require('../src/listen'), { powerMonitor } = require('electron'), fs = require('fs'), path = require('path');
module.exports = async ({ js, ok, wait, shot }) => {
  const X = D.test, until = async (f, ms = 9000) => { for (let i = 0; i < ms / 50; i++) { if (await f()) return true; await wait(50); } return false; }, ui = c => X.win.webContents.executeJavaScript(c), at = s => ui(`(e=>e&&!e.hidden&&!e.closest('[hidden]')?e.textContent||' ':'')(document.querySelector('${s}'))`);
  let mic = null, opened = 0; listen.mic.start = (on, wide) => { mic = { on, wide: !!wide }; opened++; setTimeout(() => on({ t: 'on' }), 20); }; listen.mic.stop = () => { mic = null; }; listen.mic.drop = () => { mic = null; };
  const say = async t => { mic?.on({ t: 'hearing' }); mic?.on({ t: 'level', v: .05 }); mic?.on({ t: 'text', text: t }); await wait(160); }, busy = () => X.state().job, idle = () => until(() => !busy(), 15000), pic = async n => fs.writeFileSync(path.join(process.env.OUT, `9-${n}.png`), (await X.win.webContents.capturePage()).toPNG());
  const watch = () => ui(`(window.got=[],new MutationObserver(()=>got.push(you.textContent)).observe(you,{childList:true}),1)`), got = () => ui('got.splice(0).length'), heard = async t => { await got(); await say(t); await idle(); return await got() > 0; }, pick = async n => { await js(`([...$$('#prefs .dotears .seg button')].find(b=>b.textContent==='${n}').click(),1)`); await wait(350); };
  const tapMic = async () => { await ui(`(document.querySelector('#mic').click(),1)`); await wait(200); };

  await wait(2500); await js(`(S.settings.intro=false,prefs('Dot'))`); await wait(600); await js(`($('#prefs [aria-label="Dot"]').click(),1)`); await until(() => D.up && X.state().at, 20000); await wait(1500); await watch();
  ok('listens only after a click at first', !mic && !opened && (await D.info()).ears === 'click' && !await at('#mic')); await shot('settings');
  ok('nothing in Settings is cut off', await js(`(()=>{const p=$('#prefs').getBoundingClientRect();return p.top>=0&&p.bottom<=innerHeight&&[...$$('#prefs .line,#prefs .dotears .seg button')].every(e=>e.scrollWidth<=e.clientWidth+1)})()`));
  await X.hear(); await wait(100); ok('a click hears one sentence', mic && !mic.wide && X.state().ear); mic.on({ t: 'text', text: 'what time is it' }); await wait(120); ok('and does it', await got() > 0); await idle(); ok('then it stops listening', !X.state().ear && !X.state().wide); mic = null;

  await pick('When I say Dot'); ok('the switch opens the microphone', mic?.wide && X.state().wide); ok('and shows that it is open', !!await at('#mic')); await wait(300); await pic('open'); await shot('word');
  ok('people talking are left alone', !await heard('Did you feed the cat yet?') && !await heard('I put a dot on the map.') && !await heard('Dot com companies were big.')); ok('nothing they said is shown', !/cat|map|companies/.test(await ui('document.body.innerText')));
  for (const t of ['Dot, open Notes.', 'Hey Dot! Turn the volume down', 'okay dot what is on my screen']) ok(`“${t}” is for it`, await heard(t));
  await say('Dot.'); ok('just its name: it waits for the rest', !busy() && X.state().attend); await pic('waits'); ok('and takes the next sentence', await heard('open my homework')); ok('only that one', !await heard('and what do you want for dinner'));
  await X.hear(); ok('a click does the same', X.state().attend); ok('and needs no name', await heard('open calculator'));

  const run = s => { X.begin('RUN ' + JSON.stringify(s)); }; run([['open', { app: 'Notes' }], ['see', {}], ['click', { ref: 1, what: 'New Note' }]]); if (await until(() => X.state().asking, 2500)) X.begin('yes'); await idle();
  run([['click', { ref: 2, what: 'Delete' }], ['say', 'Deleted.']]); ok('asks', await until(() => X.state().asking)); await say('Yes.'); await wait(200); ok('a yes from anyone in the room does not count', X.state().asking && /Dot, yes/.test(await at('#hint'))); await pic('hint'); await say('Dot, yes.'); ok('“Dot, yes” does', await until(() => !X.state().asking, 2000)); await idle();
  run([['click', { ref: 2, what: 'Delete' }], ['say', 'Fine.']]); await until(() => X.state().asking); await say('No!'); ok('a no always counts', await until(() => !X.state().asking, 2000)); await idle();
  run([['wait', 6000], ['say', 'Never.']]); await wait(500); await say('so anyway he scored twice'); ok('goes on while others talk', busy()); await say('Stop!'); ok('stops when you say stop', await until(() => !busy(), 4000)); await wait(300);

  await tapMic(); ok('muted: the microphone is closed', !mic && !X.state().wide); ok('and it shows', await ui(`document.querySelector('#mic').classList.contains('muted')`)); await pic('muted');
  await X.hear(); await wait(80); ok('a click still hears one sentence', mic && !mic.wide); mic.on({ t: 'nothing' }); await wait(60); mic = null;
  ok('Settings says that it is muted', await until(() => js(`!!$('#prefs .dotmuted .btn')`), 3000)); await shot('muted'); await js(`($('#prefs .dotmuted .btn').click(),1)`); await wait(300); ok('and unmutes it', mic?.wide && !await js(`!!$('#prefs .dotmuted')`));
  await tapMic(); await wait(100); ok('the little microphone mutes again, and Dot says so', !mic && await until(async () => /muted/.test(await at('#say')), 3000)); await tapMic(); ok('and opens it again', mic?.wide);
  await tapMic(); await D.turn(false); await D.turn(true); await wait(400); await watch(); ok('switching Dot on always unmutes it', mic?.wide);
  const { ask, ok: fine } = X.gate; X.gate.ask = async () => false; X.gate.ok = () => false; await D.turn(false); await D.turn(true); ok('refused by the computer: Dot says so', !mic && await until(async () => /can’t hear you yet/.test(await at('#say')), 6000));
  X.gate.ask = ask; X.gate.ok = fine; ok('allowed later: it starts listening by itself', await until(() => mic?.wide, 5000)); await wait(300); await watch();
  mic.on({ t: 'silent' }); ok('a dead microphone gets mentioned', await until(async () => /not a single sound/.test(await at('#say')), 6000)); await wait(200);
  powerMonitor.emit('lock-screen'); await wait(100); ok('a locked screen closes it', !mic); powerMonitor.emit('unlock-screen'); await wait(150); ok('unlocking opens it', mic?.wide);
  mic.on({ t: 'error', message: 'NotFoundError' }); mic = null; ok('comes back when the microphone does', await until(() => mic?.wide, 7000));

  if (await js(`$('#prefs').hidden`)) { await js(`(prefs('Dot'),1)`); await wait(500); } await pick('Always'); ok('always: no name needed', await heard('open the calculator please')); ok('but not every little noise', !await heard('Thank you.') && !await heard('Hmm') && !await heard('[MUSIC]')); await shot('always');
  run([['wait', 1500], ['say', 'Done.']]); await wait(300); const was = X.state().job; await say('my brother just walked in'); ok('hears it while it works, and goes on', was && busy() && /brother/.test(await at('#you'))); await idle();
  await pick('On click'); ok('back to clicks: closed', !mic && !X.state().wide && !await at('#mic')); await D.turn(false); await wait(200); ok('off means no microphone', !mic);
};
