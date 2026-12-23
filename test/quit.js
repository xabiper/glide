// Quitting with incognito open really quits: nothing may come back. If it hangs, the runner reports TIMED OUT.
module.exports = async ({ app, js, wait, shells }) => {
  await wait(900); await js('glide.privateWindow()'); let p; for (let i = 0; i < 60 && !p; i++) { await wait(100); p = [...shells.values()].find(s => s.isPrivate); } await wait(1200);
  console.log((p ? 'ok   ' : 'FAIL ') + 'incognito is open'); console.log((p ? 1 : 0) + '/1 passed');
  app.on('browser-window-created', () => console.log('THREW a window came back while quitting'));
  app.quit(); await new Promise(() => {});
};
