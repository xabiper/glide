// electron art/pepper/flowers.cjs <folder with corner, spray, vine, branch, rosel .png>: the renders from garland.py, made small for ui/media
const { app, BrowserWindow } = require('electron'), fs = require('fs'), path = require('path'); app.disableHardwareAcceleration();
const from = path.resolve(process.argv[2]), out = path.join(__dirname, '../../ui/media');
const LIST = [['corner', 'pepper-corner', 460, .86], ['spray', 'pepper-spray', 720, .86], ['vine', 'pepper-vine', 1000, .84], ['branch', 'pepper-branch', 720, .86], ['rosel', 'pepper-rose', 96, .9]];
const shrink = async (src, size, q) => { const im = new Image(); im.src = src; await im.decode(); let a = im, w = im.width; const step = n => { const c = document.createElement('canvas'); c.width = n; c.height = Math.round(n * im.height / im.width); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(a, 0, 0, c.width, c.height); a = c; w = n; }; while (w > size * 2) step(Math.round(w / 2)); step(size); return a.toDataURL('image/webp', q); };
app.whenReady().then(async () => {
  const w = new BrowserWindow({ show: false }); await w.loadURL('data:text/html,<p>');
  for (const [a, b, size, q] of LIST) { const u = await w.webContents.executeJavaScript(`(${shrink})('data:image/png;base64,${fs.readFileSync(path.join(from, a + '.png')).toString('base64')}',${size},${q})`), d = Buffer.from(u.split(',')[1], 'base64'); fs.writeFileSync(path.join(out, b + '.webp'), d); console.log(b, d.length); }
  app.quit();
});
