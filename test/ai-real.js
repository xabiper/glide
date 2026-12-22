// Uses real Claude (your plan). REAL_CLAUDE=1 node test/all.mjs ai-real ai-trick
module.exports = async ({ js, shot, ok, wait }) => {
  const idle = async ms => { const t = Date.now(); while (Date.now() - t < ms) { if (!await js('Assist.busy')) return true; await wait(200); } return false; };
  const last = () => js(`JSON.stringify(Assist.chat.items.at(-1).parts.map(p => p.t === 'text' ? p.text : p.t === 'step' ? '[' + p.state + ' ' + p.text + ']' : p.t === 'sites' ? p.sites.map(s => s.url) : p.t)) + ' ' + (Assist.chat.items.at(-1).error || '')`);
  await js('(S.settings.intro=false)'); await wait(2000);
  let t = Date.now(); await js(`(Assist.ask('open wikipedia and find the page about the aurora, then tell me what makes it green'),0)`); await wait(6000); await shot('working');
  ok('finishes', await idle(60000)); console.log('A', Date.now() - t, 'ms', await last()); await wait(600); await shot('aurora'); ok('on the aurora page', await js(`/aurora/i.test(active()?.url || '')`));
  t = Date.now(); await js(`(Assist.ask('find me 3 good free sites to learn guitar'),0)`);
  ok('finishes 2', await idle(60000)); console.log('B', Date.now() - t, 'ms', await last()); await wait(600); await shot('guitar'); ok('shows cards', await js(`$$('.sites button').length >= 3`));
};
