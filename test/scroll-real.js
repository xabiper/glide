// With the real Claude (uses a little of the plan): REAL_CLAUDE=1 node test/all.mjs scroll-real
module.exports = async ({ js, cmd, shot, ok, wait, U, guest }) => {
  const idle = async () => { await wait(1500); for (let i = 0; i < 220 && await js('Assist.busy'); i++) await wait(200); }, told = () => js(`$('#ai-log').lastElementChild.textContent.slice(-300)`);
  await js('(S.settings.intro=false)'); await wait(1500); cmd('assistant'); await wait(600); await js(`navigate(null,'${U}/scroll-feed')`); await wait(1000); const g = await guest();
  await js(`(Assist.ask('scroll down'),0)`); await idle(); const y = await g.executeJavaScript('scrollY'); console.log('said:', await told()); ok('scroll down scrolls down', y > 200);
  await js(`(Assist.ask('keep scrolling til you find the post about a robot'),0)`); await idle(); console.log('steps:', await js(`[...$$('#ai .st')].map(e=>e.textContent).join(' | ')`)); console.log('said:', await told()); await shot('robot');
  ok('and finds the robot', await g.executeJavaScript(`[...document.querySelectorAll('#f div')].some(d=>/robot/.test(d.textContent)&&d.getBoundingClientRect().top>0&&d.getBoundingClientRect().bottom<innerHeight)`));
};
