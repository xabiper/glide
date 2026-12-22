// The six newer themes: each one draws, moves, and stays quick.
module.exports = async ({ js, shot, ok, wait, wc }) => {
  const move = async (x0, y0, x1, y1, n = 22) => { for (let i = 0; i <= n; i++) { wc.sendInputEvent({ type: 'mouseMove', x: Math.round(x0 + (x1 - x0) * i / n), y: Math.round(y0 + (y1 - y0) * i / n + Math.sin(i / 4) * 30) }); await wait(16); } };
  const fps = () => js(`new Promise(r=>{let n=0,t=performance.now();(function f(){n++;performance.now()-t<900?requestAnimationFrame(f):r(Math.round(n/.9))})()})`);
  await js('(S.settings.intro=false)'); await wait(2200); const list = (process.env.THEMES || 'snow aurora ocean fireflies galaxy blossom whiteblossom').split(' '), slow = [];
  for (const n of list) {
    await js(`pickWorld(space(),'${n}')`); await wait(1700); ok(n + ' draws', await js(`World.name==='${n}' && !!$('.world') && $('#start').classList.contains('gl')`)); await move(800, 560, 1180, 640); await wait(250); await shot(n);
    if (process.env.THUMBS) { await js(`$$('.start-in,#tip,#world-b,#accts').forEach(e=>e.style.visibility='hidden')`); await wait(150); await shot('thumb-' + n); await js(`$$('.start-in,#tip,#world-b,#accts').forEach(e=>e.style.visibility='')`); }
    const f = await fps(); console.log(n, 'fps', f); if (f < 30) slow.push(n); await js('World.burst()'); await wait(350); await shot(n + '-tap');
  }
  ok('all quick enough', !slow.length || !!process.env.CI);
  if (list.includes('whiteblossom')) { await js(`(S.settings.theme='light',pushSettings())`); await wait(500); await js(`World.tint()`); await wait(900); await shot('white-light'); }
  await js(`$('#world-b').click()`); await wait(700); await shot('picker'); ok('eleven to pick from', await js(`$$('#pop .worlds button').length===11`)); await js(`$$('#pop .worlds button')[4].click()`); await wait(500); ok('picking one colours the window', await js(`space().world==='snow' && space().h===250`));
  await js(`(World.strict=true,window.hog=1,(function f(){if(!hog)return;const t=performance.now();while(performance.now()-t<95);requestAnimationFrame(f)})())`); for (let i = 0; i < 60 && await js(`World.name!=='currents'`); i++) await wait(200); await js('(hog=0)'); ok('a slow computer gets the light theme', await js(`World.name==='currents' && space().world==='snow'`)); await js(`(World.strict=false,pickWorld(space(),'ocean'))`); await wait(400); ok('but your own pick still wins', await js(`World.name==='ocean'`));
};
