// Who answers: Auto, Claude or Codex, next to the effort. Both are stand-ins, so this costs nothing.
const fs = require('fs'), path = require('path');
module.exports = async ({ app, js, cmd, shot, ok, wait }) => {
  const room = path.join(app.getPath('userData'), 'assistant/room'), fake = m => { fs.mkdirSync(room, { recursive: true }); fs.writeFileSync(path.join(room, 'fake-codex.txt'), m); };
  const until = async (c, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await js(c)) return true; await wait(100); } return false; };
  const ask = async t => { await js(`(Assist.ask(${JSON.stringify(t)}),0)`); await wait(200); return until('!Assist.busy', 100000); };
  const by = () => js(`(b=>b&&b.who+' '+b.level)(Assist.chat.items.at(-1).by)`), mode = () => js(`$('#ai-mode').textContent`);
  const open = async () => { await js(`$('#ai-mode').click()`); return until(`!popEl.hidden && !!$('.whom .seg') && !!$('.dial .seg')`); }, shut = async () => { await js('hidePop()'); await wait(300); };
  const press = async (box, n) => { await js(`[...$$('.${box} .seg button')].find(b=>b.textContent==='${n}').click()`); await wait(450); };
  await js('(S.settings.intro=false)'); await wait(2300); cmd('assistant'); await wait(900); ok('starts on Auto', /^Auto/.test(await mode()));
  ok('one click shows both choices', await open()); await wait(400); await shot('choices');
  ok('Auto, Claude, Codex, and the effort is still there', await js(`[...$$('.whom .seg button')].map(b=>b.textContent).join()==='Auto,Claude,Codex' && [...$$('.dial .seg button')].map(b=>b.textContent).join()==='Auto,Quick,Balanced,Deep'`));
  ok('nothing is cut off', await js(`[...$$('.whom .seg button, .dial .seg button')].every(b=>b.scrollWidth<=b.clientWidth+1) && (r=>r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight)(popEl.getBoundingClientRect())`));
  await press('whom', 'Codex'); ok('it shows what is chosen', /^Codex · Auto/.test(await mode()) && await js(`S.settings.ai.who==='Codex' && /answers everything/.test($('.whom small').textContent)`)); await shot('codex'); await shut();
  await ask('open gmail'); ok('Codex gets even a small job', await by() === 'codex quick');
  await ask('use claude: what do you think of this story'); ok('one message can still go to the other', (await by()).startsWith('claude'));
  await ask('give me feedback on my essay'); ok('and then it is Codex again', (await by()).startsWith('codex'));
  await open(); await press('dial', 'Deep'); await shut(); await ask('open gmail'); ok('the effort counts for the one you chose', await by() === 'codex deep' && /^Codex · Deep/.test(await mode()));
  await js(`Assist.call('brain',{who:'claude'})`); await js(`Assist.call('effort',{effort:'quick'})`); ok('the assistant can change it too', /^Claude · Quick/.test(await mode())); await ask('write a python script that says hi'); ok('Claude gets code when you chose Claude', await by() === 'claude quick');
  await js(`Assist.call('effort',{effort:'auto'})`); await ask(`RUN ${JSON.stringify([['say', 'Hm. '], ['tabs_list', {}], ['hand_over', { to: 'code', note: 'line 3' }], ['say', 'x']])}\n\nlook at my tabs please and sort it out`); await wait(300); ok('a hard job stays with the one you chose', await by() === 'claude deep');
  // when it can't answer, the other one covers
  await js(`Assist.call('brain',{who:'codex'})`); fake('limit'); await ask('write some javascript for me'); await wait(400); ok('Claude covers when Codex is used up', (await by()).startsWith('claude') && !await js('Assist.chat.items.at(-1).error')); fake('');
  // the switches and the choice agree with each other
  await js(`$('#ai-plus').click()`); await until(`!!$('.brain') && !popEl.hidden`); await wait(500); await shot('menu'); ok('it is in the plus menu too', await js(`$('.whom .seg .on').textContent==='Codex' && (r=>r.top>=0&&r.bottom<=innerHeight)(popEl.getBoundingClientRect())`));
  await js(`$$('.brain .sw')[1].click()`); await wait(400); ok('switching off the chosen one goes back to Auto', await js(`S.settings.ai.who==='Auto' && S.settings.ai.use.codex===false && $('.whom .seg .on').textContent==='Auto'`));
  await press('whom', 'Codex'); ok('choosing it switches it back on', await js(`S.settings.ai.use.codex===true && $$('.brain .sw')[1].classList.contains('on')`)); await press('whom', 'Auto'); await shut(); ok('and Auto is Auto', /^Auto/.test(await mode()));
};
