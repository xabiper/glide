module.exports = async ({ js, shot, ok, wait, cmd, U, wc }) => {
  await js(`(S.settings.theme='light',pushSettings())`); await wait(1200); await js(`Flow.tint()`); wc.sendInputEvent({ type: 'mouseMove', x: 1000, y: 400 }); for (let i = 0; i < 30; i++) { wc.sendInputEvent({ type: 'mouseMove', x: 900 + i * 5, y: 420 + i * 3 }); await wait(16); } await wait(300); await shot('start');
  await js(`navigate(null,'${U}/')`); await wait(900); await js(`openTab('${U}/two')`); await wait(900); await shot('page'); await js('sitePop()'); await wait(600); await shot('site'); await js('hidePop()'); cmd('address'); await wait(700); await shot('bar'); await js('closeBar()'); await wait(200);
  cmd('space-n', 3); await wait(1200); await shot('builds'); await js(`editSpace(space(),$('.space-h',space().el))`); await wait(600); await shot('edit'); await js('hidePop()'); await js(`library('History')`); await wait(600); await shot('library');
  ok('new space', await js(`(newSpace(),S.spaces.length===4)`)); await wait(1000); await shot('new-space');
};
