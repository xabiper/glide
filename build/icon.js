// Draws the app icon: the white rose (art/rose) on a midnight blue square. Saves build/icon.png at 1024px.
const { app, BrowserWindow } = require('electron'), fs = require('fs'), path = require('path');
const draw = async rose => {
  const im = new Image(); im.src = rose; await im.decode(); const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 1024; x.imageSmoothingQuality = 'high';
  x.beginPath(); x.roundRect(100, 100, 824, 824, 186); x.clip(); let g = x.createRadialGradient(380, 230, 40, 512, 540, 740); g.addColorStop(0, '#3a719e'); g.addColorStop(.45, '#1b3f60'); g.addColorStop(1, '#08182a'); x.fillStyle = g; x.fillRect(0, 0, 1024, 1024);
  x.save(); x.filter = 'brightness(1.07) contrast(1.05)'; x.shadowColor = 'rgba(2,8,16,.62)'; x.shadowBlur = 64; x.shadowOffsetY = 32; x.drawImage(im, 102, 100, 820, 820); x.restore();
  g = x.createLinearGradient(0, 100, 0, 924); g.addColorStop(0, 'rgba(255,255,255,.38)'); g.addColorStop(.3, 'rgba(255,255,255,.06)'); g.addColorStop(1, 'rgba(255,255,255,.1)'); x.lineWidth = 5; x.strokeStyle = g; x.beginPath(); x.roundRect(102.5, 102.5, 819, 819, 184); x.stroke(); return c.toDataURL('image/png');
};
app.dock?.hide();
app.whenReady().then(async () => {
  const w = new BrowserWindow({ show: false, width: 200, height: 200 }), rose = 'data:image/webp;base64,' + fs.readFileSync(path.join(__dirname, 'rose.webp')).toString('base64');
  await w.loadURL('data:text/html,<p>'); const url = await w.webContents.executeJavaScript(`(${draw})(${JSON.stringify(rose)})`);
  fs.writeFileSync(path.join(__dirname, 'icon.png'), Buffer.from(url.split(',')[1], 'base64')); app.exit(0);
});
