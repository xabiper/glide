// Clicking anywhere else closes whatever is floating on top: the page, the sidebar, the assistant, another Glide window part.
module.exports = async ({ js, cmd, ok, wait, U, wc, shot }) => {
  await js('(S.settings.intro=false)'); await wait(1500); await js(`navigate(active(),'${U}/two')`); await wait(1200); await js(`openTab('${U}/')`); await wait(1000);
  // Sent the way a real mouse click arrives, so the page swallows it if nothing of ours is on top (sendInputEvent would skip that).
  if (!wc.debugger.isAttached()) wc.debugger.attach('1.3');
  const click = async (x, y) => { for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) { await wc.debugger.sendCommand('Input.dispatchMouseEvent', { type, x: Math.round(x), y: Math.round(y), button: type === 'mouseMoved' ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1 }); await wait(30); } await wait(500); };
  const box = q => js(`(()=>{const r=$('${q}').getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]})()`), shut = q => js(`$('${q}').hidden`);
  for (const ai of [false, true]) {
    if (ai) { cmd('assistant'); await wait(900); } const n = ai ? ' (assistant open)' : ''; const page = await box('.pane.on');
    const spots = { page: [page[2] - 60, page[3] - 60], 'page corner': [page[0] + 40, page[3] - 40], sidebar: [70, 420], ...(ai ? { assistant: await box('#ai').then(r => [r[0] + 150, r[1] + 300]) } : {}) };
    for (const k in spots) { cmd('address'); await wait(700); if (!ai && k === 'page') await shot('open'); const was = await shut('#bar'); await click(...spots[k]); ok(`address bar closes: click on ${k}${n}`, !was && await shut('#bar')); if (!await shut('#bar')) { console.log(await js(`(()=>{const e=document.elementFromPoint(${spots[k]});return e.tagName+'#'+e.id+'.'+e.className})()`)); await js('closeBar()'); await wait(400); } }
  }
  const p = await box('.pane.on'), far = [p[0] + 60, p[3] - 60];
  await js(`$('#b-prefs, [data-cmd=settings]')?.click()`); await js(`$('#prefs').hidden && prefs()`); await wait(600); { const card = await box('#prefs'), at = card[0] - p[0] > 30 ? [p[0] + 14, p[3] - 60] : [p[0] + 60, p[3] - 14]; /* beside it, or under it when it fills the page */ console.log('settings:', JSON.stringify(card), JSON.stringify(at), await js(`(e=>e?.tagName+'#'+e?.id+'.'+e?.className)(document.elementFromPoint(${at}))`)); await click(...at); } ok('settings close', await shut('#prefs'));
  if (!await js(`$('#ai').hidden`)) { cmd('assistant'); await wait(900); } // the history panel can cover a small window's whole page otherwise
  const q = await box('.pane.on'); await js('library()'); await wait(600); const lib = await box('#library'), free = [Math.min(q[0] + 60, lib[0] - 20), q[3] - 60];
  await click(...free); ok('history closes', await shut('#library'));
  await js('sitePop()'); await wait(500); const open = !await shut('#pop'); await click(q[0] + (q[2] - q[0]) * .7, q[3] - 60); ok('small menus close', open && await shut('#pop'));
  await js(`active().wv.executeJavaScript('window.__c=0;addEventListener("click",()=>{window.__c++});0')`); await click(...free); ok('the page gets clicks again afterwards', await js(`active().wv.executeJavaScript('window.__c')`) === 1);
};
