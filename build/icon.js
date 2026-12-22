// Draws the app icon (the start page's stroke field, swirling) and saves build/icon.png at 1024px.
const { app, BrowserWindow } = require('electron'), fs = require('fs'), path = require('path');
const page = `<body style="margin:0"><canvas width=1024 height=1024></canvas><script>
const c=document.querySelector('canvas'),x=c.getContext('2d');
x.beginPath();x.roundRect(100,100,824,824,186);x.clip();
const g=x.createLinearGradient(200,100,820,924);g.addColorStop(0,'#1d6fa3');g.addColorStop(1,'#0c2338');x.fillStyle=g;x.fillRect(0,0,1024,1024);
x.lineCap='round';const cx=560,cy=470,G=74;
for(let r=0;r<13;r++)for(let q=0;q<13;q++){const X=92+q*G+(r%2)*G/2,Y=92+r*G,dx=X-cx,dy=Y-cy,d=Math.hypot(dx,dy),k=Math.max(0,1-d/430);
 const a0=-.5+Math.sin(X*.004)+Math.sin(Y*.005)*.6;let t=Math.atan2(dy,dx)+1.25-a0;t=Math.atan2(Math.sin(t),Math.cos(t));const a=a0+t*Math.min(1,k*2.4),l=15+k*26;
 x.globalAlpha=.3+k*.7;x.strokeStyle=k>.3?'#f4fbff':'#9ed4f5';x.lineWidth=8+k*11;x.beginPath();x.moveTo(X-Math.cos(a)*l,Y-Math.sin(a)*l);x.lineTo(X+Math.cos(a)*l,Y+Math.sin(a)*l);x.stroke();}
</script>`;
app.dock?.hide();
app.whenReady().then(async () => {
  const w = new BrowserWindow({ show: false, width: 1024, height: 1024 });
  await w.loadURL('data:text/html,' + encodeURIComponent(page));
  const url = await w.webContents.executeJavaScript(`document.querySelector('canvas').toDataURL('image/png')`);
  fs.writeFileSync(path.join(__dirname, 'icon.png'), Buffer.from(url.split(',')[1], 'base64')); app.exit(0);
});
