// Choosing the part, amount and depth: in the window, typed after /notes, and by the assistant.
const fs = require('fs'), path = require('path');
module.exports = async ({ app, js, cmd, shot, ok, wait, U, wc, type, key }) => {
  const until = async (c, ms = 12000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await js(c)) return true; await wait(100); } return false; };
  const room = path.join(app.getPath('userData'), 'assistant/room'), sent = () => JSON.parse(fs.readFileSync(path.join(room, 'writer.json'))).text, done = () => until(`Notes.job?.phase==='done' && !!Notes.cur.md`);
  const pick = n => js(`[...$$('.nt-set .seg button')].find(b=>b.textContent==='${n}').click()`);
  await js('(S.settings.intro=false)'); await wait(2200);
  const P = {
    '2:00-8:30 short focus on dates': { from: 120, to: 510, amount: 'Short', focus: 'dates' }, 'from 1:04:10 to 1:10:00 in depth': { from: 3850, to: 4200, depth: 'Deep' }, 'first 5 minutes': { from: 0, to: 300 },
    'last 10 min, very detailed': { last: 600, depth: 'Deep' }, 'minutes 2 to 8 about the war': { from: 120, to: 480, focus: 'the war' }, 'after 3:20': { from: 200 }, 'deep sea creatures': { focus: 'deep sea creatures' },
    'short and deep': { amount: 'Short', depth: 'Deep' }, 'focus on deep learning from 5:00 to 6:00': { from: 300, to: 360, focus: 'deep learning' }, 'lots of notes, simple': { amount: 'Lots', depth: 'Basics' }, 'until 2:00': { from: 0, to: 120 }, '': {},
    '10 notes': { count: 10 }, '12': { count: 12 }, 'exactly 7': { count: 7 }, 'take twelve short notes about the war': { count: 12, amount: 'Short', focus: 'the war' }, '2:00-8:30, 10 notes, focus on dates': { from: 120, to: 510, count: 10, focus: 'dates' },
    'first 5 minutes, 15 detailed bullet points': { from: 0, to: 300, count: 15, depth: 'Deep' }, 'about 5 key points': { count: 5 }, 'focus on the 10 commandments': { focus: 'the 10 commandments' }, 'about 3 points he makes': { count: 3, focus: 'he makes' }, '500 notes': { count: 100 }, 'world war 2': { focus: 'world war 2' },
  };
  const got = await js(`Object.fromEntries(${JSON.stringify(Object.keys(P))}.map(k=>[k,Notes.parse(k)]))`), tidy = o => JSON.stringify(Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v != null).sort()));
  let bad = 0; for (const k in P) if (tidy(got[k]) !== tidy(P[k])) { bad++; console.log('parsed', JSON.stringify(k), tidy(got[k]), 'wanted', tidy(P[k])); } ok('understands what you type after /notes', !bad);

  await js(`openTab('${U}/captioned')`); await wait(1500); cmd('notes'); ok('asks how first', await until(`!!$('.nt-set') && !!$('.rng')`)); await wait(600); await shot('settings'); ok('starts with the whole thing', await js(`$$('.tms input').map(i=>i.value).join()==='0:00,0:32'`));
  const a = await js(`(()=>{const r=$('.hnd').getBoundingClientRect();return [r.left+9,r.top+9]})()`), w = await js(`$('.trk').getBoundingClientRect().width`), ev = (t, x, y, o = {}) => wc.sendInputEvent({ type: t, x: Math.round(x), y: Math.round(y), button: 'left', clickCount: 1, ...o });
  ev('mouseMove', ...a); ev('mouseDown', ...a); for (let i = 1; i <= 6; i++) { ev('mouseMove', a[0] + w * .47 * i / 6, a[1], { modifiers: ['leftButtonDown'] }); await wait(16); } ev('mouseUp', a[0] + w * .47, a[1]); await wait(150);
  ok('dragging sets the start', await js(`Math.abs(Notes.setup.opt.from-15)<=1`)); await js(`$$('.tms input')[1].focus(),$$('.tms input')[1].select()`); await wait(80); await type('0:26'); key('Return'); await wait(80); ok('typing sets the end', await js(`Notes.setup.opt.to===26`));
  await pick('Short'); await pick('Deep'); await js(`$('.nt-set .askn input').focus()`); await type('oxygen'); await wait(300); await shot('settings-set'); key('Return');
  ok('writes them', await done()); let s = sent(); ok('sends only that part', s.includes('Oxygen comes from water') && !s.includes('split water and release') && !s.includes('1779') && /Only the part from 0:1\d to 0:26/.test(s)); ok('and how to write', s.includes('How much: short') && s.includes('How deep: deep') && s.includes('oxygen')); await wait(700); await shot('part'); ok('says which part', await js(`/0:1\\d–0:26/.test($('.from').textContent)`));
  await js(`$('[aria-label="Part, length and depth"]').click()`); await wait(400); await shot('change'); await js(`$('.tms .link').click()`); await pick('Lots'); await js(`$('.nt-set .btn.pri').click()`); await wait(200);
  ok('changes notes you have', await done()); s = sent(); ok('with the whole thing back', s.includes('1779') && s.includes('How much: a lot') && !s.includes('Only the part')); ok('without a second copy', await js(`Notes.all===1`)); ok('remembers your choice', await js(`S.settings.notes.amount==='Lots' && S.settings.notes.depth==='Deep'`));

  // an exact number
  const row = n => js(`(()=>{const b=$('.cnt [aria-label="${n} notes"]').getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]})()`), tap = async n => { const p = await row(n); ev('mouseMove', ...p); ev('mouseDown', ...p); ev('mouseUp', ...p); await wait(90); };
  await js(`$('[aria-label="Part, length and depth"]').click()`); await wait(400); await tap('More'); await tap('More'); await tap('Fewer'); await tap('More'); ok('the + and − set a number', await js(`Notes.setup.opt.count===11 && $('.cnt input').value==='11' && $('.nt-set .seg').classList.contains('off')`));
  await pick('Short'); ok('Short goes back to no number', await js(`!Notes.setup.opt.count && $('.cnt input').value===''`)); await js(`$('.cnt input').focus()`); await wait(80); await type('7'); await wait(350); ok('typing a number works', await js(`Notes.setup.opt.count===7 && $('.cntl small').textContent.startsWith('Exactly 7 notes')`)); await shot('number'); key('Return'); await wait(200);
  ok('writes that many', await done()); s = sent(); ok('asks for exactly that many', s.includes('exactly 7 notes') && !s.includes('How much:')); ok('a wrong number is sent back', /has 9 notes.*exactly 7 bullets/.test(JSON.parse(fs.readFileSync(path.join(room, 'writer-fix.json'))).text)); await wait(700); await shot('number-done'); ok('and ends up right', await js(`$$('#nt-notes li').length===7 && $('.from').textContent.includes('7 notes') && !$('.from').textContent.includes('asked')`)); ok('the number is only for these notes', await js(`!S.settings.notes.count`));

  // the assistant
  await js(`$('#nt-x').click()`); cmd('assistant'); await wait(800); const say = x => js(`(Assist.ask('RUN '+${JSON.stringify(JSON.stringify(x))}),0)`), idle = async () => { await wait(300); return until('!Assist.busy'); };
  await say([['take_notes', { from: '0:15', to: '0:26', amount: 'normal', depth: 'basics', focus: 'water' }], ['say', 'On it, just 0:15 to 0:26.']]); await idle(); await wait(400); ok('the assistant can start it', await done()); s = sent(); ok('with its settings', s.includes('Only the part from 0:15 to 0:26') && s.includes('How deep: basics') && s.includes('water')); await wait(600); await shot('assistant');
  await say([['take_notes', { from: '0:07', depth: 'deep', start: false }]]); await idle(); ok('or only set it up', await until(`!!$('.nt-set') && Notes.setup.opt.from===7 && Notes.setup.opt.depth==='Deep'`));
  await say([['take_notes', { count: 5, start: false }]]); await idle(); ok('the assistant can set a number', await until(`!!$('.nt-set') && Notes.setup.opt.count===5 && $('.cnt input').value==='5'`)); await wait(300); await shot('assistant-number');
  await say([['take_notes', { from: '9:00' }]]); await idle(); const r = JSON.parse(fs.readFileSync(path.join(room, 'results.json'))).at(-1); ok('and hears when a time is too late', /only 0:3\d long/.test(r[2]) || (console.log(r), false));
};
