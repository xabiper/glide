const fs = require('fs'), path = require('path');
module.exports = async ({ app, js, shells, ok, wait, U, wc, webContents, guest }) => {
  await wait(1200); await js(`navigate(null,'${U}/')`); await wait(900);
  const g = await guest(); await g.executeJavaScript(`document.cookie='a=1;max-age=9999'`);
  ok('page has no node access', await g.executeJavaScript(`typeof require==='undefined' && typeof process==='undefined' && typeof glide==='undefined'`));
  await js('saveNow()'); await js('glide.privateWindow()'); await wait(1800);
  const p = [...shells.values()].find(s => s.isPrivate); ok('private window opens', !!p); const pjs = c => p.win.webContents.executeJavaScript(`(async()=>{const r=await (${c});try{return structuredClone(r)}catch{return null}})()`);
  await pjs(`navigate(null,'${U}/two')`); for (let i = 0; i < 60 && !await pjs('!!active().wcId && active().ready'); i++) await wait(150); await wait(600); const pg = webContents.fromId(await pjs('active().wcId'));
  ok('private has separate cookies', (await pg.executeJavaScript('document.cookie')) === ''); await wait(1800);
  const read = f => { try { return fs.readFileSync(path.join(app.getPath('userData'), f), 'utf8'); } catch { return ''; } };
  ok('private page not in saved history', read('history.json').includes(U + '/"') && !read('history.json').includes('/two') && !read('state.json').includes('/two'));
  fs.writeFileSync(path.join(process.env.OUT, 'private.jpg'), (await p.win.webContents.capturePage()).resize({ width: 1200 }).toJPEG(80)); p.win.close(); await wait(400);
  wc.reload(); await wait(2500); for (let i = 0; i < 60 && !await js('!!active()?.ready').catch(() => false); i++) await wait(150); ok('tabs come back after restart', await js(`active()?.title==='Test page' && active().ready`));
  await js(`run(active(),"window.open('about:blank','x','width=300,height=300')?1:0",false)`); await wait(300);
  await js(`wait=0`).catch(() => {}); await wait(5200); const n = await js('space().tabs.length'); await g.executeJavaScript('1').catch(() => {});
  const g2 = await guest(); await g2.executeJavaScript(`window.open('${U}/two');0`); await wait(500); ok('unasked pop-up blocked', await js('space().tabs.length') === n);
};
