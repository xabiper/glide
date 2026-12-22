module.exports = async ({ js, shot, ok, wait, wc }) => {
  await wait(300); await shot('intro-1'); await wait(350); await shot('intro-2'); await wait(450); await shot('intro-3'); await wait(1600);
  const move = async (x0, y0, x1, y1, n = 26) => { for (let i = 0; i <= n; i++) { wc.sendInputEvent({ type: 'mouseMove', x: Math.round(x0 + (x1 - x0) * i / n), y: Math.round(y0 + (y1 - y0) * i / n + Math.sin(i / 4) * 30) }); await wait(16); } };
  const fps = () => js(`new Promise(r=>{let n=0,t=performance.now();(function f(){n++;performance.now()-t<1200?requestAnimationFrame(f):r(Math.round(n/1.2))})()})`);
  await shot('start'); await js(`World.set('rain')`); await wait(2500); await move(820, 200, 1230, 320); await move(1230, 420, 800, 560); await wait(200); await shot('rain'); ok('rain runs', await js(`World.name==='rain'&&!!$('.world')`)); console.log('rain fps', await fps());
  for (const [n, hr] of [['day', 13], ['dusk', 17.7], ['night', 23]]) { await js(`(WORLDS.hour=${hr},World.set('currents'),World.set('sky'))`); await wait(1000); await move(800, 640, 1200, 700); await js(`World.burst()`); await wait(300); await shot('sky-' + n); }
  console.log('sky fps', await fps()); await js(`World.set('ink')`); await wait(900); await move(700, 150, 1200, 700); await move(1200, 250, 760, 600); await shot('ink-dark'); console.log('ink fps', await fps());
  await js(`(S.settings.theme='light',pushSettings())`); await wait(400); await js(`(World.set('currents'),World.set('ink'))`); await wait(700); await move(700, 150, 1200, 700); await shot('ink-light');
  await js(`$('#world-b').click()`); await wait(700); await shot('picker'); await js('prefs()'); await wait(700); await shot('settings'); ok('no gl fallback', await js(`$('#start').classList.contains('gl')`));
};
