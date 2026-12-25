// The assistant: how much it asks (the same four ways as Dot), several steps in one go, and pictures that come along with games
const fs = require('fs'), path = require('path');
module.exports = async ({ app, js, cmd, shot, ok, wait, U, guest }) => {
  const res = () => { try { return JSON.parse(fs.readFileSync(path.join(app.getPath('userData'), 'assistant/room/results.json'))); } catch { return []; } }, last = () => res().at(-1) || [];
  const until = async (c, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await js(c)) return true; await wait(60); } return false; };
  // says what to do; answers true when it stopped to ask (and then says no)
  const ask = async (steps, words = 'do it') => {
    await js(`(Assist.ask(${JSON.stringify(words + '\nRUN ' + JSON.stringify(steps))}),0)`); await wait(200);
    await until(`!Assist.busy||[...document.querySelectorAll('#ai-log .askc button')].some(b=>/^(no|not now|don)/i.test(b.textContent)&&!b.disabled&&b.offsetParent)`, 30000);
    const q = await js('Assist.busy');
    if (q) { await js(`([...document.querySelectorAll('#ai-log .askc button')].filter(b=>/^(no|not now|don)/i.test(b.textContent)&&b.offsetParent).at(-1)?.click(),1)`); await until('!Assist.busy', 8000); }
    await wait(150); return q;
  };
  const shut = async () => { await js('(hidePop(),1)'); await wait(250); };
  const mode = async (n, stay) => { await js(`$('#ai-mode').click()`); await until(`!!$('.rules .seg')&&!popEl.hidden`); await wait(120); await js(`[...$$('.rules .seg button')].find(b=>b.textContent==='${n}').click()`); await wait(350); if (!stay) await shut(); };
  await js('(S.settings.intro=false)'); await wait(2200); cmd('assistant'); await wait(800); await js(`(openTab('${U}/form'),1)`); await wait(1200);
  const g = await guest(), sent = () => g.executeJavaScript('window.sent||0'), send = [['read_page', {}], ['click', { ref: { $: 'Send' } }]];

  await js(`$('#ai-mode').click()`); await until(`!!$('.rules .seg')`); await wait(500);
  const fits = `(r=>r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth)(popEl.getBoundingClientRect())&&[...$$('.rules .seg button')].every(b=>b.scrollWidth<=b.clientWidth+1)`;
  ok('starts on Medium', await js(`$('.rules .seg .on').textContent==='Medium'`)); await shot('menu'); ok('nothing is cut off', await js(fits)); await shut();
  await mode('Custom', true); ok('custom has its own switches', await js(`$$('.rmore .sw').length>=4`)); ok('and they fit', await js(fits)); await shot('custom'); await shut();

  await mode('Medium'); ok('medium asks before it sends', await ask(send) && !await sent());
  await mode('Full'); ok('full is shown', /Full/.test(await js(`$('#ai-mode').textContent`))); ok('full does it', !await ask(send) && await sent() === 1);
  await mode('Safe'); ok('safe asks again', await ask(send) && await sent() === 1);
  await mode('Medium');

  const t0 = Date.now(); await ask([['read_page', {}], ['do_steps', { steps: [{ tool: 'type', ref: { $: 'Search box' }, text: 'socks' }, { tool: 'type', ref: { $: 'Message' }, text: 'hello' }, { tool: 'press', key: 'Tab' }] }]]);
  console.log('three steps', Date.now() - t0, 'ms', String(last()[2]).slice(0, 300)); ok('several steps in one go', await g.executeJavaScript(`document.querySelector('[name=q]').value+'|'+msg.value`) === 'socks|hello');
  ok('still asks in the middle', await ask([['read_page', {}], ['do_steps', { steps: [{ tool: 'click', ref: { $: 'Send' } }, { tool: 'type', ref: { $: 'Message' }, text: 'never' }] }]]));
  ok('and stops there', await g.executeJavaScript('msg.value') === 'hello' && await sent() === 1);
  await ask([['do_steps', { steps: [{ tool: 'click', ref: 9999 }, { tool: 'press', key: 'Tab' }] }]]); console.log('stopped:', String(last()[2]).slice(0, 200)); ok('says where it stopped', /Step 1 of 2/.test(last()[2]));

  await js(`(openTab('${U}/turns'),1)`); await wait(1300); const t = await guest(), box = await t.executeJavaScript(`(r=>[r.left,r.top,innerWidth])(c.getBoundingClientRect())`); await ask([['look_at_page', {}]]); const big = +(String(last()[2]).match(/picture is (\d+) by/) || [])[1] / box[2], t1 = Date.now(); // how much bigger the picture is than the page depends on the screen
 
  await ask([['look_at_page', {}], ['do_steps', { steps: [{ tool: 'click', x: Math.round((box[0] + 60) * big), y: Math.round((box[1] + 60) * big) }], wait_change: 8 }]], 'play this');
  console.log('move and answer', Date.now() - t1, 'ms', String(last()[2]).slice(0, 300)); ok('a game: waits for the other side', await t.executeJavaScript('b.filter(Boolean).length') === 2); ok('and shows the new board', /image/.test(JSON.stringify(last())));
};
