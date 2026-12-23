// Picking an account: Google's page answers with a chain of hops back to the site, in the tab and in a pop-up window.
const { session, webContents } = require('electron');
module.exports = async ({ js, ok, wait, guest, click }) => {
  const ses = session.fromPartition(await js('glide.partition')), log = []; await js('(S.settings.intro=false)'); await wait(900);
  const CSS = '<style>a,button{display:block;width:300px;height:60px}</style>';
  ses.protocol.handle('https', async q => {
    const u = new URL(q.url); log.push(q.method + ' ' + u.hostname + u.pathname + ' ' + (/Electron/.test(q.headers.get('user-agent')) ? 'Electron' : 'plain'));
    const html = b => new Response('<!doctype html><title>' + u.hostname + '</title>' + b, { headers: { 'content-type': 'text/html' } }), to = l => new Response('', { status: 302, headers: { location: l } });
    if (u.hostname === 'accounts.google.com') {
      if (u.pathname === '/tap') return html(`<script>const c=document.cookie;(opener||parent).postMessage('tap '+(opener?'window ':'frame ')+(/who=sam/.test(c)?'knows you':'does not know you'),'*');opener&&setTimeout(()=>close(),200)</script>`);
      if (u.pathname === '/choose') return html(CSS + `<a id=acc href="#">Sam</a><form id=f method=POST action="/pick${u.search}"></form><script>acc.onclick=e=>{e.preventDefault();f.submit()}</script>`);
      if (u.pathname === '/pick') { await wait(300); return to('https://accounts.google.com/hop' + u.search); }
      if (u.pathname === '/hop') return to(u.searchParams.get('w') ? 'https://site.test/closer' : 'https://site.test/back');
    }
    if (u.pathname === '/auth') return to('https://accounts.google.com/choose');
    if (u.pathname === '/back') return html('<h1>Signed in</h1>');
    if (u.pathname === '/closer') return html(`<script>opener&&opener.postMessage('token','*');setTimeout(()=>close(),200)</script>`);
    if (u.pathname === '/tap') return html(CSS + `<button id=big onclick="open('https://accounts.google.com/tap','g','width=500,height=600')">Sign in with Google</button><iframe src="https://accounts.google.com/tap"></iframe><script>var got=[];onmessage=e=>got.push(e.data)</script>`);
    return html(CSS + `<button id=in onclick="location='https://accounts.google.com/choose'">Sign in here</button><button id=via onclick="location='/auth'">Through the site</button><button id=pop onclick="open('https://accounts.google.com/choose?w=1','g','width=500,height=600')">Pop-up</button><script>onmessage=e=>{if(e.data==='token')document.title='got it'}</script>`);
  });
  const hit = async (w, sel) => { const r = await w.executeJavaScript(`(()=>{const r=document.querySelector('${sel}').getBoundingClientRect();return [r.left+40,r.top+20]})()`); click(w, ...r); };
  await js(`navigate(active(),'https://site.test/')`); await wait(1200); let g = await guest(); await hit(g, '#in'); await wait(1500); console.log('at', g.getURL()); await hit(g, '#acc'); await wait(2500);
  console.log('tab ends at', g.getURL() + '\n ' + log.join('\n ')); ok('picking an account in a tab goes on to the site', g.getURL() === 'https://site.test/back');
  // the usual way in: the site itself sends you to Google. Done twice, because the second time used to be different
  for (const n of [1, 2]) { log.length = 0; await js(`navigate(active(),'https://site.test/')`); await wait(1200); g = await guest(); await hit(g, '#via'); await wait(1600); const at = g.getURL(), ua = await g.executeJavaScript('navigator.userAgent'); if (at.includes('/choose')) await hit(g, '#acc'); await wait(1600); const after = await g.executeJavaScript('navigator.userAgent'); console.log(n, at, g.getURL() + '\n ' + log.join('\n ')); ok('sent to Google and back, time ' + n, at.includes('/choose') && g.getURL() === 'https://site.test/back' && log.length === 6); ok('only Google sees Electron', /Electron/.test(ua) && !/Electron/.test(after)); }
  log.length = 0; await js(`navigate(active(),'https://site.test/')`); await wait(1200); g = await guest(); const had = new Set(webContents.getAllWebContents().map(x => x.id)); await hit(g, '#pop'); await wait(1800);
  const p = webContents.getAllWebContents().find(x => !had.has(x.id)); console.log('popup', p?.getURL());
  if (p) { await hit(p, '#acc'); await wait(2000); for (let i = 0; i < 24 && !p.isDestroyed(); i++) await wait(250); console.log('popup ends', (p.isDestroyed() ? 'closed' : p.getURL()) + ' ' + g.getTitle() + '\n ' + log.join('\n ')); }
  ok('picking an account in a pop-up finishes the sign-in', g.getTitle() === 'got it' && (!p || p.isDestroyed()));
  // Google's own "Continue as …" pop-up: its script only draws one itself when the browser doesn't claim it can, and it has to recognise the account you already use in Glide
  await ses.cookies.set({ url: 'https://accounts.google.com/', name: 'who', value: 'sam', secure: true, sameSite: 'no_restriction' });
  await js(`navigate(active(),'https://site.test/tap')`); await wait(1500); g = await guest(); await hit(g, '#big'); let got = []; for (let i = 0; i < 24 && got.length < 2; i++) { await wait(250); got = await g.executeJavaScript('got'); } console.log('tap', JSON.stringify(got));
  ok("Google is left to draw its own pop-up", await g.executeJavaScript(`!('IdentityCredential' in window)`)); ok('it knows the account on the page', got.includes('tap frame knows you')); ok('and in its window', got.includes('tap window knows you'));
};
