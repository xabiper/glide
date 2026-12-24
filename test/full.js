// Full screen comes back after Glide is closed and opened again. Really fills the screen, so only on GitHub's computers.
const fs = require('fs'), path = require('path');
module.exports = async ({ app, ok, wait, shells, U, webContents }) => {
  if (!process.env.CI) { console.log('skipped: this one fills the whole screen'); return ok('left this computer alone', true); }
  const saved = () => { try { return JSON.parse(fs.readFileSync(path.join(app.getPath('userData'), 'window.json'), 'utf8')); } catch { return {}; } }, until = async f => { for (let i = 0; i < 100; i++) { if (await f()) return true; await wait(100); } return false; }, win = () => [...shells.values()].find(s => !s.isPrivate)?.win;
  app.on('before-quit', e => e.preventDefault()); // on Windows closing the last window would end the test too
  const again = async () => { const old = win(); old.close(); await until(() => old.isDestroyed()); await wait(700); const at = saved(); app.emit('activate'); await until(() => win()?.isVisible()); await wait(2500); return at; };
  await wait(1500); win().setBounds({ x: 40, y: 40, width: 800, height: 600 }); await wait(1200); ok('remembers the size', saved().width === 800 && !saved().full);
  await again(); ok('a normal window stays one', !win().isFullScreen() && win().getBounds().width === 800);
  win().setFullScreen(true); ok('goes full screen', await until(() => win().isFullScreen() && saved().full)); await wait(1500);
  let at = await again(); console.log('saved', JSON.stringify(at)); ok('full screen comes back', at.full && await until(() => win().isFullScreen())); ok('and keeps its old size for later', saved().width === 800);
  win().setFullScreen(false); ok('leaving it is remembered', await until(() => !win().isFullScreen() && saved().full === false)); await wait(1500); await again(); ok('so it stays a window', !win().isFullScreen());
  const w = win().webContents; await until(() => w.executeJavaScript('booted').catch(() => false)); await w.executeJavaScript(`(openTab('${U}/'),1)`); let g; await until(() => g = webContents.getAllWebContents().find(c => c.getType() === 'webview' && c.getURL() === U + '/')); await wait(1500);
  await g.executeJavaScript(`document.documentElement.requestFullscreen().then(()=>1,e=>e.message)`, true); const filled = await until(() => win().isFullScreen()); await wait(800); console.log('video fills the screen:', filled, JSON.stringify(saved())); ok('a full screen video doesn’t count', filled && !saved().full); await g.executeJavaScript('document.exitFullscreen().then(()=>1,()=>0)', true); await wait(1200);
};
