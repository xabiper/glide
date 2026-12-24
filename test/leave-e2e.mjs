// Closing Glide must not lose what a page was keeping: starts Glide, lets a page hide its sign-in the way Discord does, quits, starts it again and looks.
//   node test/leave-e2e.mjs [path to a Glide app's program]
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import http from 'node:http'; import os from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module';
const root = path.join(import.meta.dirname, '..'), exe = process.argv[2] || createRequire(import.meta.url)('electron'), args = process.argv[2] ? [] : [root], wait = ms => new Promise(r => setTimeout(r, ms));
const page = `<!doctype html><title>keeps</title><p>keeps</p><script>window.was=localStorage.getItem('signin');window.late=localStorage.getItem('late');
if(was)localStorage.setItem('seen',was);let mine=was||'made-up';localStorage.removeItem('signin');addEventListener('beforeunload',e=>{if(e.isTrusted)localStorage.setItem('signin',mine)});addEventListener('pagehide',()=>localStorage.setItem('hide','1'))</script>`;
const srv = http.createServer((_q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(page); }); await new Promise(r => srv.listen(0, '127.0.0.1', r)); const url = `http://127.0.0.1:${srv.address().port}/`;
async function start(data) {
  const port = 9300 + Math.floor(Math.random() * 600), p = spawn(exe, [...args, `--remote-debugging-port=${port}`, '--mute-audio'], { env: { ...process.env, GLIDE_DATA: data, GLIDE_UPDATE_BASE: 'http://127.0.0.1:9' }, stdio: 'ignore' }); let gone = false; p.on('exit', () => { gone = true; });
  const to = async (want, code) => { for (let i = 0; i < 80; i++) { try { const t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => (want.startsWith('http') ? t.url === want : t.url.includes(want))); if (t) { const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((a, b) => { ws.onopen = a; ws.onerror = b; });
    const m = await new Promise(res => { ws.onmessage = e => res(JSON.parse(e.data)); ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: code, returnByValue: true, awaitPromise: true, userGesture: true } })); setTimeout(() => res(null), 3000); }); ws.close(); if (m && !m.result?.exceptionDetails) return m.result.result.value; } } catch {} await wait(400); } throw Error('no answer from ' + want); };
  return { p, to, gone: () => gone };
}
const quit = async a => { const t = Date.now(); if (process.platform === 'win32') await a.to('ui/index.html', `(setTimeout(()=>glide.winButton('close'),50),1)`); else a.p.kill('SIGTERM'); for (let i = 0; i < 80 && !a.gone(); i++) await wait(100); if (!a.gone()) { a.p.kill('SIGKILL'); return -1; } return Date.now() - t; };
let bad = 0; const ok = (what, good, more = '') => { console.log(good ? 'ok   ' : 'FAIL ', what, more); if (!good) bad++; };
// quit: Glide closes. window: only its window does, which on a Mac leaves Glide running. stuck: another page never answers.
async function round(how) {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'glide-leave-')), open = u => `(S.settings.intro=false,openTab('${u}'),1)`; let a = await start(data);
  await a.to('ui/index.html', open(url)); await wait(1500); const hidden = await a.to(url, `(localStorage.setItem('late','1'),[localStorage.getItem('signin'),mine].join())`); ok(how + ': the page hides its sign-in while it is open', hidden === ',made-up', hidden);
  if (how === 'stuck') { await a.to('ui/index.html', open(url + 'stuck')); await wait(1500); await a.to(url + 'stuck', `(setTimeout(()=>{for(;;);},100),1)`); await wait(600); }
  // on Windows closing the last window closes Glide too, so there is nobody left to ask: just time it
  if (how === 'window' && process.platform !== 'win32') { await a.to('ui/index.html', `(setTimeout(()=>glide.winButton('close'),50),1)`); await wait(1500); }
  const took = await quit(a); ok(how + ': Glide closes quickly', took >= 0 && took < 7000, took + ' ms'); await wait(600);
  a = await start(data); await a.to('ui/index.html', open(url)); await wait(1200); const back = await a.to(url, `[localStorage.getItem('seen'),late,localStorage.getItem('hide')].join()`);
  ok(how + ': its last word was saved', back.startsWith('made-up'), back); ok(how + ': what it saved a moment before is there', back.split(',')[1] === '1', back); await quit(a);
}
await Promise.all(['quit', 'window', 'stuck'].map(h => round(h).catch(e => ok(h, false, e.message)))); srv.close(); process.exit(bad ? 1 : 0);
