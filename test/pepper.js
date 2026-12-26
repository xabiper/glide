// Pepper mode: the garden, pages that leave as petals from left to right, tabs that arrive on a gust, and everything back as it was afterwards.
module.exports = async ({ js, shot, ok, wait, cmd, wc, U }) => {
  const til = async (code, n = 60) => { for (let i = 0; i < n; i++) { if (await js(code)) return true; await wait(200); } return false; };
  // computers with animations switched off get no petals at all; this test is about the petals
  console.log('reduced motion here:', await js(`(()=>{const real=window.matchMedia.bind(window),was=real('(prefers-reduced-motion: reduce)').matches;window.matchMedia=q=>/reduced-motion/.test(q)?{matches:false,addEventListener(){},removeEventListener(){}}:real(q);return was})()`));
  await js(`(S.settings.intro=false,S.settings.theme='light',S.settings.closeFx='Burn',pickWorld(space(),'rain'),pushSettings(),1)`); await wait(900);
  ok('off to begin with', await js(`!Pepper.on() && World.name==='rain' && getComputedStyle($('#sprig')).display==='none'`));
  ok('the assistant can turn it on', /Pepper mode is on/.test(await js(`Assist.call('theme',{pepper_mode:true})`)));
  ok('its own theme, always dark', await js(`World.name==='pepper' && shade()==='dark' && document.body.classList.contains('pepper') && space().world==='rain'`));
  ok('the garden loads', await til('World.about()?.ready')); await wait(1500); await shot('garden');
  ok('flowers in the sidebar', await js(`getComputedStyle($('#sprig')).display==='block'`)); ok('the petals are ready', await til('Petals.ready()'));

  // push a lantern that nothing covers
  const at = async p => { const r = await js('(r=>[r.left,r.top])(start.getBoundingClientRect())'); for (const type of ['mouseDown', 'mouseUp']) wc.sendInputEvent({ type, x: Math.round(r[0] + p[0]), y: Math.round(r[1] + p[1]), button: 'left', clickCount: 1 }); };
  const free = await js(`World.about().lamps.findIndex(l=>{const r=start.getBoundingClientRect(),e=document.elementFromPoint(r.left+l.at[0],r.top+l.at[1]);return e&&start.contains(e)&&!e.closest('button,input,.omni,.start-in')})`);
  ok('a lantern is within reach', free >= 0);
  const angle = () => js(`Math.abs(World.about().lamps[${free}].a)`), still = await angle(); await at(await js(`World.about().lamps[${free}].at`)); let far = 0;
  for (let i = 0; i < 25; i++) { far = Math.max(far, await angle()); await wait(60); }
  await shot('lantern'); console.log('lantern', still, far); ok('a lantern swings when you push it', far > still + .12);

  await js(`openTab('${U}/two')`); await wait(500); ok('a tab arrives with petals', await js('Petals.busy>0')); await wait(1500); ok('and they clear away', await til('!Petals.busy'));
  const n = await js('space().tabs.length'); cmd('close-tab'); ok('a page leaves as petals', await til('Petals.last&&Petals.busy>0')); await shot('leaving');
  const w = await js('Petals.last'); console.log('petals', JSON.stringify(w)); ok('from left to right, bit by bit', w.when[0] < w.when[1] - .2 && w.when[1] < w.when[2] - .2 && w.n > 80);
  ok('ends clean', await til(`!Petals.busy && getComputedStyle($('#petals')).display==='none' && space().tabs.length===${n - 1} && $$('.pane:not(#start):not(#music)').length===[...T.values()].filter(t=>t.view).length`));
  cmd('new-tab'); await wait(250); await shot('new-tab'); ok('the new tab is there afterwards', await til(`!start.classList.contains('bloom') && isStart(active())`)); ok('and can be typed in', await til(`document.activeElement.id==='start-q'`));

  await js(`prefs('Look')`); await wait(500); await shot('settings');
  ok('settings show it is on', await js(`$('[aria-label="Pepper mode"]').getAttribute('aria-checked')==='true' && $$('#prefs .on').some(b=>b.textContent==='Petals')`));
  await js(`$('[aria-label="Pepper mode"]').click()`); await wait(500); ok('and turn it off again', await js(`!Pepper.on() && $('[aria-label="Pepper mode"]').getAttribute('aria-checked')==='false'`)); await js(`hideCard('#prefs')`);
  ok('everything as it was', await js(`World.name==='rain' && S.settings.closeFx==='Burn' && shade()==='light' && !document.body.classList.contains('pepper') && S.settings.pepperWas===undefined`));
  await js(`(Pepper.turn(true),pickWorld(space(),'ocean'),1)`); await wait(400); ok('choosing another theme leaves it too', await js(`!Pepper.on() && World.name==='ocean'`));
  await til('!Petals.busy'); await js(`(S.settings.calm=true,Pepper.turn(true),1)`); await js(`openTab('${U}/two')`); await wait(900); const m = await js('space().tabs.length'), quiet = await js('CALM && !Petals.busy'); cmd('close-tab'); await wait(500); console.log('less motion', quiet, m, JSON.stringify(await js('[CALM,Petals.busy,space().tabs.length]'))); ok('no petals for who wants less motion', quiet && await js(`!Petals.busy && space().tabs.length===${m - 1}`)); await js(`(S.settings.calm=false,Pepper.turn(false),1)`);
  await js('saveNow()');
};
