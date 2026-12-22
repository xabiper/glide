module.exports = async ({ js, shot, ok, wait, guest, cmd, clickEl, webContents }) => {
  await wait(1200); const go = async (u, ms) => { await js(`openTab('${u}')`); await wait(ms); };
  await go('https://en.wikipedia.org/wiki/Koenigsegg', 3500); ok('wikipedia', await js(`/Koenigsegg/.test(active().title)`)); await shot('wiki');
  cmd('reader'); await wait(1300); await shot('wiki-reader'); cmd('reader'); await wait(300); cmd('sidebar'); await wait(120); await shot('collapse-mid'); await wait(600); cmd('sidebar'); await wait(700);
  await go('https://www.youtube.com/watch?v=jNQXAC9IVRw', 6500); await shot('youtube'); const g = await guest(); console.log('video', await g.executeJavaScript(`(()=>{const v=document.querySelector('video');return v&&[v.paused,v.currentTime,v.readyState]})()`)); await g.executeJavaScript(`document.querySelector('video')?.play()`, true); await wait(1200);
  await go('https://www.theverge.com/', 5500); await shot('news'); const b = await js('active().blocked'); ok('ads blocked on a news site: ' + b, b > 0); ok('now playing shows', await js(`$('#playing').classList.contains('on')`));
  cmd('space-n', 1); cmd('overview'); await wait(330); await shot('ov-mid'); await wait(1400); await shot('ov'); console.log('hl', await js(`$('.hl',space().el).style.cssText`)); cmd('overview'); await wait(700); ok('icons picked up', await js(`S.shortcuts.filter(s=>s.icon).length>0`)); console.log(await js(`navigator.userAgent`));
};
