// The real clipboard. Only on test computers (or with CLIP=1), because it would get in the way of whoever is using this one.
const { clipboard, ClipboardItem, nativeImage, session } = require('electron'), { execFileSync } = require('child_process'), fs = require('fs'), path = require('path'), os = require('os');
module.exports = async ({ js, ok, wait, guest, clickEl }) => {
  const clip = require('../src/clip');
  const MAC = process.platform === 'darwin', flat = (w, h, c) => { const b = Buffer.alloc(w * h * 4, 255); for (let i = 0; i < b.length; i += 4) b[i] = c; return nativeImage.createFromBitmap(b, { width: w, height: h }); };
  const sh = (cmd, args) => { try { return execFileSync(cmd, args, { encoding: 'utf8', timeout: 40000 }); } catch (e) { return 'ERR ' + e.message.slice(0, 200); } }, ps = c => sh('powershell', ['-NoProfile', '-STA', '-Command', c]);
  const size = async () => { const i = (await clipboard.read())[0], t = i?.types.find(x => x === 'image/png'); return t ? nativeImage.createFromBuffer(Buffer.from(await (await i.getType(t)).arrayBuffer())).getSize().width : 0; };
  session.fromPartition(await js('glide.partition')).protocol.handle('https', () => new Response('<!doctype html><title>Doc</title><div id=ed contenteditable style="min-height:300px" onpaste="window.got=[...event.clipboardData.files].map(f=>f.type).join()">Hi</div>', { headers: { 'content-type': 'text/html' } }));
  await js(`(S.settings.intro=false,1)`); await wait(900); await js(`(openTab('https://doc.test/'),1)`); await wait(1500);
  const g = await guest(), into = async img => { g.focus(); await clickEl('#ed'); await wait(250); await g.executeJavaScript(`(window.got='',ed.innerHTML='Hi',ed.focus(),1)`); await clip.paste(g, img); const see = () => g.executeJavaScript(`window.got||(document.querySelector('#ed img')?'image/png inserted':'')`); for (let i = 0; i < 30 && !await see(); i++) await wait(100); const r = await see(); console.log('pasted:', r || 'nothing', '| cursor in the document:', await g.executeJavaScript(`document.hasFocus()+' '+(document.activeElement===ed)`)); return r; };
  ok('the document is open', !!g && await g.executeJavaScript(`!!document.querySelector('#ed')`)); if (clip.OFF) return ok('leaves the clipboard of somebody’s own computer alone', true);

  await clipboard.write([new ClipboardItem({ 'text/plain': 'my own words', 'text/html': '<b>my own words</b>' })]);
  ok('a picture gets pasted into a document', /image\/png/.test(await into(flat(120, 80, 40)))); await wait(3600);
  ok('and the words they had copied come back', await clipboard.readText() === 'my own words'); const types = (await clipboard.read())[0]?.types || []; ok('with their looks', types.includes('text/html'));
  await clip.picture(flat(77, 50, 200)); await into(flat(120, 80, 40)); await wait(3600); ok('a picture they had copied comes back', await size() === 77);
  await clipboard.writeText('before'); await into(flat(120, 80, 40)); await wait(500); await clipboard.writeText('copied just now'); await wait(3200); ok('something they copy right after stays', await clipboard.readText() === 'copied just now');

  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'glide-clip-')), 'homework.txt'); fs.writeFileSync(file, 'x'); if (MAC) sh('osascript', ['-e', `set the clipboard to (POSIX file "${file}")`]); else ps(`Set-Clipboard -Path '${file}'`);
  const files = () => MAC ? sh('osascript', ['-e', 'clipboard info']) : ps('(Get-Clipboard -Format FileDropList | % { $_.Name }) -join ","'), had = files(); console.log('files before', had.trim().slice(0, 300), '|', JSON.stringify((await clipboard.read()).map(i => i.types))); await into(flat(120, 80, 40)); await wait(3600); const now = files(); console.log('files after', now.trim().slice(0, 300), '|', JSON.stringify((await clipboard.read()).map(i => i.types)));
  ok('a file they had copied comes back', MAC ? /furl/.test(had) && /furl/.test(now) : /homework/.test(had) && /homework/.test(now));

  const v = (op, a) => js(`glide.vault(${JSON.stringify(op)},${JSON.stringify(a || {})})`); await v('create', { how: 'none' }); await v('save', { url: 'https://shop.test', user: 'sam', password: 'blue-Otter-7731' }); const l = await v('list'), id = (Array.isArray(l) ? l : l?.items || l?.list || [])[0]?.id; console.log('vault', !!id);
  await v('copy', { id, what: 'password' }); ok('a password can be copied', await clipboard.readText() === 'blue-Otter-7731'); await wait(2400); ok('and is wiped a little later', await clipboard.readText() === '');
  await v('copy', { id, what: 'password' }); await clipboard.writeText('something else'); await wait(2400); ok('but not something copied after it', await clipboard.readText() === 'something else');
};
