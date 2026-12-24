// With the real Claude (uses a little of the plan): REAL_CLAUDE=1 node test/all.mjs drag-real
module.exports = async ({ js, cmd, shot, ok, wait, U, guest }) => {
  const idle = async () => { await wait(1500); for (let i = 0; i < 400 && await js('Assist.busy'); i++) await wait(200); };
  await js('(S.settings.intro=false)'); await wait(1500); cmd('assistant'); await wait(600); await js(`navigate(null,'${U}/board')`); await wait(1000); const g = await guest();
  await js(`(Assist.ask('move my essay card to finished, turn the volume to half, and take wikipedia off my new tab page'),0)`); await idle(); await shot('done');
  console.log('steps:', await js(`[...$$('#ai .st')].map(e=>e.textContent).join(' | ')`)); console.log('said:', await js(`$('#ai-log').lastElementChild.textContent.slice(-300)`));
  ok('moved the card', await g.executeJavaScript(`c1.parentElement.id==='done'`)); ok('set the slider', Math.abs(await g.executeJavaScript('+vol.value') - 100) <= 8); ok('took the bookmark off', await js(`!S.shortcuts.some(s=>s.title==='Wikipedia') && S.shortcuts.length===5`));
};
