// electron put.cjs <big rose.png> <folder with f_000.png…> <folder with p00.png…>: turns the renders into the small files Glide ships with
const { app, BrowserWindow } = require('electron'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '../..'), [big, fr, pt] = process.argv.slice(2);
const shrink = async (src, size, q, crop) => { const im = new Image(); im.src = src; await im.decode(); let a = im, w = im.width; const step = n => { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = n; x.imageSmoothingQuality = 'high'; if (a === im && crop) x.drawImage(im, w * crop, w * crop, w * (1 - crop * 2), w * (1 - crop * 2), 0, 0, n, n); else x.drawImage(a, 0, 0, n, n); a = c; w = n; }; if (crop) step(Math.round(w * (1 - crop * 2))); while (w / 2 > size) step(w / 2); step(size); return a.toDataURL('image/webp', q); };
app.dock?.hide(); app.whenReady().then(async () => {
  const w = new BrowserWindow({ show: false, width: 200, height: 200 }), out = path.join(root, 'ui/media/rose'); fs.mkdirSync(out, { recursive: true }); await w.loadURL('data:text/html,<p>');
  const go = (f, size, q, crop = 0) => w.webContents.executeJavaScript(`(${shrink})(${JSON.stringify('data:image/png;base64,' + fs.readFileSync(f).toString('base64'))},${size},${q},${crop})`), save = (f, u) => fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64'));
  if (big) { save(path.join(root, 'build/rose.webp'), await go(big, 1080, .95)); save(path.join(out, 'mark.webp'), await go(big, 64, .9, .06)); const u = await go(big, 112, .86, .06), p = path.join(root, 'src/results.js'); fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/const ROSE = '[^']*'/, () => `const ROSE = '${u}'`)); }
  if (fr) for (const f of fs.readdirSync(fr).filter(f => /^f_\d+\.png$/.test(f)).sort()) save(path.join(out, String(+f.match(/\d+/)[0]).padStart(2, '0') + '.webp'), await go(path.join(fr, f), 600, .84));
  if (pt) for (const f of fs.readdirSync(pt).filter(f => /^p\d+\.png$/.test(f)).sort()) save(path.join(out, f.replace('.png', '.webp')), await go(path.join(pt, f), 200, .84));
  app.exit(0);
});
