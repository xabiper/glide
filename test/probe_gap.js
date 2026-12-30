// measures only: how long after changing tabs does a click still go to the wrong page, or to nobody?
const http = require('http');
module.exports = async ({ js, wc, ok, wait, webContents }) => {
  const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(`<!doctype html><title>${q.url}</title><body style="margin:0;background:#fff"><button style="position:fixed;inset:0;width:100%;height:100%;border:0">${q.url}</button><script>n=[0,0,0];for(const [i,e] of ['pointerdown','pointerup','click'].entries())addEventListener(e,()=>n[i]++,true)</script>`); }).listen(0, '127.0.0.1');
  await new Promise(r => srv.once('listening', r)); const U = `http://127.0.0.1:${srv.address().port}`; wc.debugger.attach('1.3');
  const mouse = (type, x, y, o = {}) => wc.debugger.sendCommand('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, ...o }).catch(e => console.log('mouse', e.message));
  const until = async (c, ms = 9000) => { for (const t = Date.now(); Date.now() - t < ms; await wait(40)) if (await js(c).catch(() => false)) return true; return false; };
  const pages = () => webContents.getAllWebContents().filter(g => { try { return g.getType() === 'webview' && g.getURL().startsWith(U); } catch { return false; } });
  const read = async () => { const m = {}; for (const g of pages()) m[g.id] = await g.executeJavaScript('n').catch(() => [0, 0, 0]); return m; };
  await js(`(S.settings.intro=false,1)`); await until(`!document.getElementById('intro')`);
  for (const p of ['/a', '/b', '/c', '/d']) { await js(`(openTab('${U}${p}'),1)`); await until(`active().ready&&!active().loading&&!active().view.classList.contains('fresh')`); await wait(250); }
  const [W, H] = await js('[innerWidth,innerHeight]'), X = Math.round(W * .6), Y = Math.round(H * .5), t0 = Date.now(), sum = {};
  for (let round = 0; round < 4; round++) for (const gap of [0, 16, 33, 50, 80, 120, 200, 350]) {
    if (Date.now() - t0 > 60000) break; const a = await read(); await mouse('mouseMoved', X, Y, { button: 'none', buttons: 0 });
    const cost = await js(`(()=>{const t=performance.now(),l=space().tabs.map(x=>T.get(x)).filter(t=>t.wv);activate(l[(l.indexOf(active())+1)%l.length]);return performance.now()-t})()`); if (gap) await wait(gap);
    mouse('mousePressed', X, Y); await wait(40); await mouse('mouseReleased', X, Y); await wait(260); const b = await read(), now = await js('active().wcId');
    const got = Object.keys(b).map(k => [+k === now ? 'new' : 'old', b[k].map((v, i) => v - (a[k] || [0, 0, 0])[i]).join('')]).filter(x => x[1] !== '000').map(x => x.join(':')).join(' ') || 'nobody';
    (sum[gap] ||= []).push(got + (cost > 30 ? ` (${Math.round(cost)}ms)` : '')); }
  for (const g in sum) console.log('GAP', String(g).padStart(3), 'ms:', sum[g].join(' | ')); ok('measured', true); srv.close();
};
