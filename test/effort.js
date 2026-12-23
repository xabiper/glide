// The effort switch: Auto, or one that stays put. Glide still picks who answers.
const fs = require('fs'), path = require('path');
module.exports = async ({ app, js, cmd, shot, ok, wait }) => {
  const read = f => { try { return JSON.parse(fs.readFileSync(path.join(app.getPath('userData'), 'assistant/room', f))); } catch { return {}; } }, last = () => read('codex.json').turns?.at(-1) || {};
  const until = async (c, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await js(c)) return true; await wait(100); } return false; };
  const ask = async t => { await js(`(Assist.ask(${JSON.stringify(t)}),0)`); await wait(200); return until('!Assist.busy', 100000); };
  const by = () => js(`(b=>b&&b.who+' '+b.level)(Assist.chat.items.at(-1).by)`), mode = () => js(`$('#ai-mode').textContent`);
  const set = async n => { await js(`$('#ai-mode').click()`); await until(`!!$('.dial .seg')`); await js(`[...$$('.dial .seg button')].find(b=>b.textContent==='${n}').click()`); await wait(450); };
  await js('(S.settings.intro=false)'); await wait(2300); cmd('assistant'); await wait(900); ok('starts on Auto', /^Auto/.test(await mode()));
  await js(`$('#ai-mode').click()`); await until(`!!$('.dial .seg')`); await wait(400); await shot('dial');
  ok('one click opens it', await js(`[...$$('.dial .seg button')].map(b=>b.textContent).join()==='Auto,Quick,Balanced,Deep' && $('.dial .seg .on').textContent==='Auto'`));
  ok('nothing is cut off', await js(`[...$$('.dial .seg button')].every(b=>b.scrollWidth<=b.clientWidth+1) && (r=>r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight)($('.dial').getBoundingClientRect())`)); await js('hidePop()'); await wait(300);
  await set('Deep'); ok('it shows what is set', /^Deep/.test(await mode()) && await js(`S.settings.ai.effort==='Deep' && /Smartest/.test($('.dial small').textContent)`)); await js('hidePop()'); await wait(300);
  await ask('open gmail'); ok('Deep makes even a small job deep, still with Claude', await by() === 'claude deep');
  await ask('write a python script that says hi'); ok('and code still goes to Codex, thinking hard', await by() === 'codex deep' && last().effort === 'high');
  await set('Quick'); await js('hidePop()'); await wait(300); await ask('why does my python code break, build it from scratch'); ok('Quick keeps hard code quick', await by() === 'codex quick' && last().effort === 'low');
  await ask(`RUN ${JSON.stringify([['say', 'Hm. '], ['tabs_list', {}], ['hand_over', { to: 'code', note: 'line 3' }], ['say', 'x']])}\n\nlook at my tabs please and sort it out`); await wait(300); ok('handing over keeps your effort', await by() === 'codex quick');
  await js(`Assist.call('effort',{effort:'auto'})`); ok('the assistant can change it', /^Auto/.test(await mode())); await ask('open gmail'); ok('Auto decides by itself again', await by() === 'claude quick');
  await set('Balanced'); await js('hidePop()'); await wait(300); await js(`$('#ai-plus').click()`); await until(`!!$('.brain') && !popEl.hidden`); await wait(500); await shot('menu');
  ok('it is in the plus menu too', await js(`$('.dial .seg .on').textContent==='Balanced' && (r=>r.top>=0&&r.bottom<=innerHeight)($('.dial').getBoundingClientRect())`)); await js('hidePop()'); await wait(300);
};
