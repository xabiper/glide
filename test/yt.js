module.exports = async ({ js, shot, ok, wait, guest }) => {
  await wait(1200); await js(`openTab('https://www.youtube.com/watch?v=jNQXAC9IVRw')`);
  const t0 = Date.now(); let r = 0;
  for (let i = 0; i < 24 && !r; i++) { await wait(1000); r = await guest().then(g => g.executeJavaScript(`document.querySelector('ytd-watch-metadata h1')?.innerText?.length||0`)).catch(() => 0); }
  ok('youtube page fills in after ' + (Date.now() - t0) + ' ms', r); await wait(1500); await shot('yt');
  await js('pip()'); await wait(1200); ok('pops out', await (await guest()).executeJavaScript('!!document.pictureInPictureElement'));
  await js(`openTab('https://accounts.google.com/')`); await wait(4500); await shot('google-login');
};
