// A website and the microphone: what it is told before, during and after the question. With a pretend microphone and a pretend computer switch.
const { systemPreferences: P } = require('electron');
module.exports = async ({ js, ok, wait, guest, shot, U }) => {
  let allowed = true; P.askForMediaAccess = async () => allowed; P.getMediaAccessStatus = () => allowed ? 'granted' : 'denied';
  let g; const go = async u => { await js(`(navigate(target(),'${u}/'),1)`); await wait(900); g = await guest(); await wait(300); };
  const run = c => Promise.race([g.executeJavaScript(c, true).catch(e => 'ERR ' + e.message), wait(9000).then(() => 'still waiting')]);
  const state = (n = 'microphone') => run(`navigator.permissions.query({name:'${n}'}).then(p=>p.state)`);
  const mic = () => run(`navigator.mediaDevices.getUserMedia({audio:true}).then(s=>s.getAudioTracks()[0].readyState).catch(e=>e.name)`);
  const card = async (ms = 5000) => { for (let i = 0; i < ms / 100; i++) { if (await js(`!!$('#perm .card')`)) return true; await wait(100); } return false; };
  const press = async (n, keep) => { if (keep) await js(`($('#perm .sw').click(),1)`); await js(`([...$$('#perm .btn')].find(b=>b.textContent==='${n}').click(),1)`); };
  const toast = () => js(`$('#toasts').textContent`), L = U.replace('127.0.0.1', 'localhost');

  await wait(1200); await go(U);
  ok('not asked yet reads as that, not as blocked', await state() === 'prompt' && await state('camera') === 'prompt');
  ok('other answers are left alone', await run(`navigator.permissions.query({name:'geolocation'}).then(p=>p.state)`) === 'denied');
  let r = mic(); ok('it asks', await card()); await press('Don’t allow'); ok('no means no', await r === 'NotAllowedError'); await wait(400);
  r = mic(); await card(); await press('Allow'); ok('yes opens it', await r === 'live');
  ok('and the page can see that', await state() === 'granted'); ok('but not the camera', await state('camera') === 'prompt');
  await wait(300); r = mic(); ok('no second question on the same page', !await card(700) && await r === 'live');

  await go(L); ok('another site has to ask by itself', await state() === 'prompt');
  await go(U); ok('coming back later asks again', await state() === 'prompt');
  await go(L); allowed = false; r = mic(); await card(); await press('Allow', true); ok('blocked by the computer', await r === 'NotAllowedError');
  ok('Glide says who blocks it', /is blocking the microphone/.test(await toast()) && /Open Settings/.test(await toast()));
  for (let i = 0; i < 30 && await js(`!!$('#perm .card')`); i++) await wait(100); await wait(500); await shot('blocked'); allowed = true; r = mic(); { const again = await card(500), got = await r; ok('works as soon as the computer allows it', !again && got === 'live', again + ' ' + got); }
  await go(U); await go(L); ok('remembered', await state() === 'granted' && await mic() === 'live');
};
