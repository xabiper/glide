// Games on websites: the ones that must stay as they are. The ones that get smoother are in games.js.
const http = require('http');
// ms: what one picture costs at full sharpness. how=live follows the sharpness while it runs, start only looks once, think costs the same at any size, still draws once
const GAME = `<!doctype html><title>Pretend game</title><style>html,body{margin:0;height:100%;overflow:hidden;background:#123}canvas{width:100%;height:100%;display:block}</style><canvas id=c></canvas><script>
const q=new URL(location).searchParams,how=q.get('how'),ms=+q.get('ms'),x=c.getContext('2d'),full=innerWidth*innerHeight*devicePixelRatio**2;window.first=devicePixelRatio;let R=devicePixelRatio;const real=+q.get('real')||0;
const fit=()=>{if(how!=='start')R=devicePixelRatio;c.width=innerWidth*R;c.height=innerHeight*R};addEventListener('resize',fit);fit();window.n=0;addEventListener('mousedown',e=>window.hit=[e.clientX,e.clientY]);
const base=innerWidth*innerHeight*(real||devicePixelRatio)**2;const draw=t=>{n++;const end=performance.now()+ms*(how==='think'?1:c.width*c.height/base);x.fillStyle='#246';x.fillRect(0,0,c.width,c.height);x.fillStyle='#fc3';x.fillRect((t/5)%c.width,c.height/2,40*R,40*R);while(performance.now()<end);if(how!=='still')requestAnimationFrame(draw)};requestAnimationFrame(draw)</script>`;
module.exports = async ({ js, ok, wait, shot, guest }) => {
  const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html;charset=utf-8' }); const p = srv.address().port; r.end(q.url.startsWith('/site') ? `<!doctype html><title>Game site</title><style>body{margin:0;font:16px system-ui}iframe{width:100%;height:88vh;border:0;display:block}</style><b>All games</b><iframe src="http://localhost:${p}/play?how=live&ms=42"></iframe>` : GAME); }).listen(0); await new Promise(r => srv.once('listening', r)); const U = `http://127.0.0.1:${srv.address().port}`;
  const until = async (c, ms = 15000) => { for (let i = 0; i < ms / 150; i++) { if (await js(c)) return true; await wait(150); } return false; }, game = async c => { const g = await guest(); return g.mainFrame.framesInSubtree.find(f => f.url.includes('how='))?.executeJavaScript(c); }, open = async u => { await js(`(document.querySelectorAll('#toasts .toast').forEach(e=>e.remove()),navigate(active(),'${U}${u}'),1)`); await until(`active().url.includes('${u.split('?')[0]}')&&!active().loading`); };
  const toasts = `document.querySelector('#toasts').textContent`, gm = 'active().gm', size = 'c.width*c.height', real = await js('devicePixelRatio');
  await js(`(S.settings.intro=false,window.quick=setInterval(()=>{const t=active();if(t.gm&&t.gm.next)t.gm.next=1;Games.tick(t)},300),1)`); // the same steps, without the pauses between them

  await open('/play/think?how=think&ms=42'); const s2 = await game(size); ok('slow for another reason: it tries', await until(`${gm}?.done`, 30000)); await wait(300); ok('and puts it back, because it didn’t help', await game(size) === s2 && await js(`!${gm}.px&&!/runs smoother/.test(${toasts})`)); console.log('think:', await js(`JSON.stringify(${gm})`));
  await open('/play/fine?how=live&ms=1'); const s3 = await game(size); await until(`Games.on(active())`, 12000); await wait(3500); ok('a game that runs well stays as it is', await js(`Games.on(active())&&!${gm}.px&&${gm}.fps>=50`) && await game(size) === s3);
  await open('/play/still?how=still&ms=1'); await until(`${gm}?.miss>1`, 12000); ok('a picture that stands still is no game', await js(`!Games.on(active())&&!Smooth.holds(active())`));
  ok('the assistant can do it too', /No game/.test(JSON.stringify(await js(`Smooth.tool({do:'game_smooth'})`))));
  await js(`navigate(active(),'http://127.0.0.1:1/')`); await until('!!active().errEl', 8000); ok('nothing is left over on a page that did not open', await js(`!Games.on(active())&&$('#addr-light').hidden`));
  await js('clearInterval(quick)'); srv.close(); srv.closeAllConnections?.();
};
