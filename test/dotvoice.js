// Dot talking out loud, and what it does with a groan or a laugh. Pretend microphone and pretend voice, so nothing is opened, downloaded or played.
const D = require('../src/dot'), listen = require('../src/listen');
module.exports = async ({ js, ok, wait, shot }) => {
  process.env.GLIDE_DOT_MUTE = '1'; const X = D.test, until = async (f, ms = 9000) => { for (let i = 0; i < ms / 50; i++) { if (await f()) return true; await wait(50); } return false; }, ui = c => X.win.webContents.executeJavaScript(c), text = s => ui(`document.querySelector('${s}').textContent`);
  let mic = null; listen.mic.start = (on, wide) => { mic = { on, wide: !!wide }; setTimeout(() => on({ t: 'on' }), 20); }; listen.mic.stop = () => { mic = null; }; listen.mic.drop = () => { mic = null; };
  const said = []; let stops = 0, hold = false; Object.assign(listen.voice, { warm: async () => true, drop() {}, stop() { stops++; }, say: async o => { said.push(o); setTimeout(() => { listen.voice.on({ t: 'talking' }); listen.voice.on({ t: 'mouth', v: .6 }); }, 15); if (!hold) setTimeout(() => listen.voice.on({ t: 'quiet' }), 220); } });
  const asked = []; const begin = t => { X.begin(t); }, idle = () => until(() => !X.state().job, 15000), run = s => begin('RUN ' + JSON.stringify(s)), quiet = () => until(() => !X.state().speaking), hear = async (t, tags = [['Speech', .8]]) => { mic?.on({ t: 'hearing' }); mic?.on({ t: 'text', text: t, tags }); await wait(180); };

  await wait(2500); await js(`(S.settings.intro=false,prefs('Dot'))`); await wait(600); await js(`($('#prefs [aria-label="Dot"]').click(),1)`); await until(() => D.up && X.state().at, 20000); await wait(1300);
  ok('no voice until one is picked', !said.length && (await D.info()).speech.voice === 'off'); await js(`(prefs('Dot'),1)`); await wait(400); await shot('off');
  ok('ten voices to pick from', await js(`$$('#prefs .dv').length`) === 10); await js(`([...$$('#prefs .dv')].find(b=>/Maya/.test(b.textContent)).click(),1)`); await wait(400);
  await until(() => said.length === 2); ok('a pick is heard right away', said.length === 2 && said.every(s => s.voice === 'F3') && /Maya/.test(said[1].text)); ok('with two different tones', said[0].tone[0] !== said[1].tone[0]); ok('it shows as picked', await js(`$('#prefs .dv.on')?.textContent.includes('Maya')`)); await shot('voices');
  ok('Settings fits on the screen', await js(`(()=>{const p=$('#prefs').getBoundingClientRect(),l=[...$$('#prefs .line,#prefs .dv,#prefs .seg button')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.textContent.slice(0,30));return p.top>=0&&p.bottom<=innerHeight&&!l.length||JSON.stringify([p.top,p.bottom,innerHeight,l])})()`) === true);
  await js(`([...$$('#prefs .dotvoice .seg button')].find(b=>b.textContent==='Soft').click(),1)`); await until(() => said.at(-1)?.volume === .55); ok('softer', said.at(-1).volume === .55);

  await quiet(); said.length = 0; run([['say', '[happy] Your list is in Notes. [sorry] <sigh> The water was missing. Want me to add it?']]); await idle(); await wait(80);
  ok('says it sentence by sentence', said.map(s => s.text).join('|') === 'Your list is in Notes.|<sigh> The water was missing.|Want me to add it?', said.map(s => s.text)); ok('each in its tone', said[0].tone[1] > 1 && said[1].tone[1] < 1); await wait(900); const shown = await text('#say');
  ok('the bubble has no marks in it', /^Your list is in Notes\. The water was missing\./.test(shown) && !/[[\]<>]/.test(shown), shown); await quiet();
  run([['click', { ref: 1, what: 'Go' }]]); await idle(); await quiet();

  hold = true; said.length = 0; run([['say', '[calm] This is a long answer.']]); await idle(); await wait(200); ok('its mouth moves with the sound', X.state().speaking && await ui(`document.querySelector('#dot').classList.contains('flap')`)); await wait(400); const s0 = stops; await X.hear(); ok('a click makes it listen instead', stops > s0 && !X.state().speaking && !!mic); ok('and the mouth closes', !await ui(`document.querySelector('#dot').classList.contains('flap')`));
  await ui(`(window.got=[],new MutationObserver(()=>got.push(you.textContent)).observe(you,{childList:true}),1)`); const seen = () => ui('got.splice(0)');
  mic.on({ t: 'text', text: 'Uuuugh.', tags: [['Groan', .4], ['Speech', .1]] }); await wait(150); ok('a groan is a groan', (await seen()).includes('groan')); await idle(); ok('and gets an answer', X.state().spoken.length > 0); hold = false; listen.voice.on({ t: 'quiet' });

  await D.ears('always'); await wait(200); hold = true; run([['say', 'I opened your homework folder.']]); await idle(); await wait(100); await seen(); await hear('opened your homework folder'); ok('it does not listen to itself', !(await seen()).length && !X.state().job); const s1 = stops; await hear('Stop!'); ok('stop makes it quiet', stops > s1 && !X.state().speaking); hold = false;
  await seen(); await hear('Haha', [['Laughter', .8]]); ok('laughing nearby is left alone', !(await seen()).length); await D.ears('word'); await wait(150); await hear('Ugh', [['Groan', .5]]); ok('so is a groan, until you say its name', !(await seen()).length);
  await quiet(); run([['say', '[curious] Should it go in Pages?']]); await idle(); ok('after a question it waits for the answer', await until(() => X.state().attend, 4000)); await until(async () => /Pages/.test(await text('#say')), 3000); ok('with the question still there', /Pages/.test(await text('#say')) && await ui(`!document.querySelector('#say').hidden`)); await seen(); await hear('yeah in Pages'); ok('and no name is needed', (await seen()).some(t => /Pages/.test(t))); await idle(); await quiet();

  said.length = 0; run([['voice', { name: 'Max' }], ['say', 'Better?']]); await idle(); await wait(80); ok('it can change its own voice', said.at(-1)?.voice === 'M2'); await quiet(); await D.voice('off'); said.length = 0; run([['say', 'Quiet now.']]); await idle(); ok('off is off', !said.length); await D.turn(false);
};
