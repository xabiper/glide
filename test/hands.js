// The assistant has a hand of its own: it clicks and types while you go on typing, and only puts your cursor somewhere when you ask for that.
module.exports = async ({ js, ok, wait, U, guest, shells, webContents, shot }) => {
  const shell = [...shells.values()][0].win.webContents, until = async (c, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await js(c)) return true; await wait(80); } return false; };
  const run = (...s) => js(`(Assist.ask('RUN '+${JSON.stringify(JSON.stringify(s))}),0)`), done = async () => { await wait(250); return until('!Assist.busy', 25000); };
  shell.debugger.attach('1.3'); await shell.debugger.sendCommand('Emulation.setFocusEmulationEnabled', { enabled: true }); // test windows never come to the front, but this one has to feel like it has
  const LETTERS = 'the quick brown fox jumps over the lazy dog and runs far away into the quiet green hills while the assistant is busy with the page ';
  // The real keyboard goes to whatever has the focus, so that is where these keys go too.
  let front = 0; const follow = setInterval(() => js(`(a=>a.tagName==='WEBVIEW'?[...T.values()].find(t=>t.wv===a)?.wcId||0:0)(document.activeElement)`).then(v => { front = v || 0; }, () => {}), 4);
  const focused = () => { const g = front && webContents.fromId(front); return g && !g.isDestroyed() ? g : shell; };
  const keys = async on => { while (on.go) { const c = LETTERS[on.n % LETTERS.length], keyCode = c === ' ' ? 'Space' : c, w = focused(); on.text += c; on.n++; w.sendInputEvent({ type: 'keyDown', keyCode }); w.sendInputEvent({ type: 'char', keyCode: c }); w.sendInputEvent({ type: 'keyUp', keyCode }); await wait(45); } };
  const start = () => { const on = { go: true, n: 0, text: '' }; on.p = keys(on); on.stop = async () => { await wait(200); on.go = false; await on.p; await wait(400); }; return on; };
  await js('(S.settings.intro=false)'); await wait(800); await js(`(openTab('${U}/two'),1)`); await wait(700); await js(`(openTab('${U}/form'),1)`); await wait(1000);
  const form = await guest(), formTab = await js('active().id'), vals = () => form.executeJavaScript(`[...document.querySelectorAll('input,textarea')].map(e=>e.value).join('|')`), box = { $: 'Search box' };
  await run(['say', 'Awake.']); await wait(300); await until('!Assist.busy', 90000);

  // 1. typing in the chat while it works on the page
  await run(['read_page', {}], ['type', { ref: box, text: 'mill river' }], ['click', { ref: box }], ['press', { key: 'End' }], ['press', { key: 'x' }], ['read_page', {}]); await wait(60); await js(`($('#ai-in').value='',$('#ai-in').focus(),1)`);
  let on = start(); await done(); await on.stop(); const chat = await js(`$('#ai-in').value`), page = await vals(), one = page.split('|').find(v => v.startsWith('mill')) || ''; console.log('chat', JSON.stringify(chat), 'typed', JSON.stringify(on.text), '| page', page);
  ok('it types and clicks on the page', one.startsWith('mill riverx')); ok('nothing you type meanwhile ends up there', one === 'mill riverx'); ok('every letter you typed is in the chat', chat === on.text); ok('your cursor is still in the chat', await js(`document.activeElement.id==='ai-in'`));

  // 2. on another tab, typing there, while it goes on in its own
  await js(`($('#ai-in').value='',1)`); await run(['read_page', {}], ['wait_for', { seconds: 2 }], ['type', { ref: box, text: 'far away' }], ['click', { ref: box }], ['press', { key: 'End' }], ['press', { key: 'y' }]); await wait(500);
  await js(`(openTab('${U}/form'),1)`); await wait(900); const mine = await js('active().id'), g2 = await guest(); await g2.executeJavaScript(`(document.querySelectorAll('input')[0].focus(),1)`); await js('(active().wv.focus(),1)'); await wait(120);
  on = start(); await done(); await on.stop(); const there = await g2.executeJavaScript(`document.querySelectorAll('input')[0].value`), own = await vals(), two = own.split('|').find(v => v.startsWith('far')) || ''; console.log('mine', JSON.stringify(there), 'typed', JSON.stringify(on.text), '| page', own); await shot('elsewhere');
  ok('it does not pull you back to its tab', await js('active().id') === mine); ok('it goes on in its own tab', two.startsWith('far awayy')); ok('your letters all stay in yours', there === on.text); ok('and none in its tab', two === 'far awayy'); ok('nothing is left of it on screen', !await js(`$$('.pane.work').length`));

  // 3. asked to click a box for you
  await js(`(activate(T.get('${formTab}')),1)`); await wait(500); await js(`($('#ai-in').focus(),1)`); await run(['read_page', {}], ['click', { ref: box, for_person: true }]); await done(); await wait(700);
  ok('asked to click a box for you, your cursor goes there', await js(`document.activeElement===T.get('${formTab}').wv`) && await form.executeJavaScript(`document.activeElement.value.startsWith('far')`)); on = start(); await wait(400); await on.stop(); const after = await vals(); console.log('after', after, 'typed', on.text); ok('and you can type straight away', after.replace('far awayy', '').includes(on.text)); await shot('yours');
  await js(`($('#ai-in').focus(),1)`); await wait(150); await run(['read_page', {}], ['click', { ref: { $: 'Message' }, for_person: true }]); await done(); await wait(500);
  ok('asked again for another box, it goes there too, without a question first', await js(`document.activeElement===T.get('${formTab}').wv`) && await form.executeJavaScript(`document.activeElement.tagName==='TEXTAREA'`));
  // 4. a document in a frame, like Word: it writes there while you type in the chat, and takes up its place again each time
  await js(`(openTab('${U}/doc-word'),1)`); await wait(1500); const doc = await guest(), text = () => doc.mainFrame.framesInSubtree.find(f => f.url.includes('wordframe')).executeJavaScript(`document.querySelector('#WACViewPanel_EditingElement').innerText`);
  const line = 'The river rose again in spring and the mill stood under water for a week.'; await run(['read_page', {}], ['write', { text: line }], ['write', { text: 'It dried out by May.' }]); await wait(60); await js(`($('#ai-in').value='',$('#ai-in').focus(),1)`);
  on = start(); await done(); await on.stop(); const wrote = await text(), said = await js(`$('#ai-in').value`); console.log('doc', JSON.stringify(wrote), '| chat', JSON.stringify(said), 'typed', JSON.stringify(on.text));
  ok('it writes in a document while you type in the chat', wrote.includes(line) && wrote.includes('It dried out by May.')); ok('and every letter goes to the right place', said === on.text && wrote.replace(/\s+/g, ' ').trim().endsWith(line + ' It dried out by May.'));

  await js(`(newTab(),1)`); await wait(500); await run(['click', { ref: 1, for_person: true }]); await done(); ok('nothing breaks without a page', !await js('Assist.busy')); clearInterval(follow);
};
