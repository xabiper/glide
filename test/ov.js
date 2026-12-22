module.exports = async ({ js, shot, wait, cmd, ok, U, wc, guest, clickEl }) => {
  await wait(1200); await js(`navigate(null,'${U}/')`); await wait(900);
  await js(`openTab('${U}/two')`); await wait(900); await js(`openTab('${U}/')`); await wait(1500);
  cmd('overview'); await wait(330); await shot('mid'); await wait(1200); await shot('after-mid'); await wait(1500); await shot('later');
  cmd('overview'); await wait(700);
  // drop a tab on the right half of the page to split
  const ev = (type, x, y) => wc.sendInputEvent({ type, x: Math.round(x), y: Math.round(y), button: 'left', clickCount: 1, modifiers: type === 'mouseMove' ? ['leftButtonDown'] : [] });
  const [x, y] = await js(`(()=>{const r=T.get(space().tabs[1]).el.getBoundingClientRect();return [r.left+60,r.top+17]})()`);
  ev('mouseMove', x, y); ev('mouseDown', x, y); for (let i = 1; i <= 14; i++) { ev('mouseMove', x + i * 65, y + i * 20); await wait(16); } await wait(350); await shot('drop'); ev('mouseUp', x + 910, y + 280); await wait(900);
  ok('drag to split', await js(`$$('.pane.on').length===2`)); await shot('dropped');
  await js(`(space().split=null,paintAll())`); await js(`activate(T.get(space().tabs[0]))`); await wait(400);
  await js(`sleep(T.get(space().tabs[1]),true)`); ok('sleeps', await js(`!T.get(space().tabs[1]).wv`)); await js(`activate(T.get(space().tabs[1]))`); const t0 = Date.now(); let up = false; for (let i = 0; i < 60 && !up; i++) { await wait(150); up = await js(`active().title==='Second page' && active().ready`); } console.log('woke after', Date.now() - t0, 'ms'); ok('wakes', up);
  await js(`saveNow()`); await js(`activate(T.get(space().tabs[0]))`); await wait(400); const g = await guest();
  for (let i = 0; i < 12; i++) { g.sendInputEvent({ type: 'mouseWheel', x: 300, y: 300, deltaX: 40, deltaY: 0, canScroll: true }); await wait(16); } await wait(50); await shot('swipe'); await wait(600); console.log('after swipe start page:', await js(`isStart(active())`));
};
