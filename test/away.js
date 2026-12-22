// Clicking anywhere else closes whatever is floating on top: the page, the sidebar, the assistant, another Glide window part.
module.exports = async ({ js, cmd, ok, wait, U, wc, shot }) => {
  await js('(S.settings.intro=false)'); await wait(1500); await js(`navigate(active(),'${U}/two')`); await wait(1200); await js(`openTab('${U}/')`); await wait(1000);
  const click = async (x, y) => { for (const type of ['mouseMove', 'mouseDown', 'mouseUp']) { wc.sendInputEvent({ type, x: Math.round(x), y: Math.round(y), button: 'left', clickCount: 1 }); await wait(30); } await wait(500); };
  const box = q => js(`(()=>{const r=$('${q}').getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]})()`), shut = q => js(`$('${q}').hidden`);
  for (const ai of [false, true]) {
    if (ai) { cmd('assistant'); await wait(900); } const n = ai ? ' (assistant open)' : ''; const page = await box('.pane.on');
    const spots = { page: [page[2] - 60, page[3] - 60], 'page corner': [page[0] + 40, page[3] - 40], sidebar: [70, 420], ...(ai ? { assistant: await box('#ai').then(r => [r[0] + 150, r[1] + 300]) } : {}) };
    for (const k in spots) { cmd('address'); await wait(700); if (!ai && k === 'page') await shot('open'); const was = await shut('#bar'); await click(...spots[k]); ok(`address bar closes: click on ${k}${n}`, !was && await shut('#bar')); if (!await shut('#bar')) { console.log(await js(`(()=>{const e=document.elementFromPoint(${spots[k]});return e.tagName+'#'+e.id+'.'+e.className})()`)); await js('closeBar()'); await wait(400); } }
  }
  const p = await box('.pane.on'), far = [p[0] + 60, p[3] - 60];
  await js(`$('#b-prefs, [data-cmd=settings]')?.click()`); await js(`$('#prefs').hidden && prefs()`); await wait(600); await click(...far); ok('settings close', await shut('#prefs'));
  await js(`library()`); await wait(600); await click(...far); ok('history closes', await shut('#library'));
  await js(`$('#site-b, #b-site, #addr .site')?.click()`); await wait(500); if (!await shut('#pop')) { await click(...far); ok('small menus close', await shut('#pop')); }
};
