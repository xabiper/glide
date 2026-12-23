// The assistant writing in documents: plain editors, chat boxes, forms and sheets.
const fs = require('fs'), path = require('path');
module.exports = async ({ app, js, cmd, shot, ok, wait, U, guest }) => {
  const file = path.join(app.getPath('userData'), 'assistant/room/results.json'), res = () => { try { return JSON.parse(fs.readFileSync(file)); } catch { return []; } };
  const until = async (c, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await js(c)) return true; await wait(100); } return false; }, idle = () => until('!Assist.busy', 40000);
  const run = async (...l) => { await js(`(Assist.ask('RUN '+${JSON.stringify(JSON.stringify(l))}),0)`); await wait(150); await idle(); const r = res().at(-1); return { bad: r[1], t: String(r[2]) }; }, go = async (n, ms = 1100) => { await js(`navigate(null,'${U}/doc-${n}')`); await wait(ms); const g = await guest(); return c => g.executeJavaScript(c); };
  const check = (t, v, r) => ok(t, v || (console.log(t, '->', String(typeof r === 'object' ? JSON.stringify(r) : r).slice(0, 900)), false));
  await js('(S.settings.intro=false)'); await wait(1800); cmd('assistant'); await wait(500);
  // a plain editor, and a chat box next to it
  let r, h, d, g = await go('plain', 800); r = await run(['write', { text: 'Pay **rent**\n- one\n- two' }]); h = await g('e.innerHTML'); check('plain editor: adds, keeps, bold works', h.includes('Buy milk on Friday.') && /<(b|strong)>rent<\/(b|strong)>/.test(h) && /- one/.test(h) && /- two/.test(h) && !/\*\*/.test(h), h + r.t); await shot('plain');
  r = await run(['read_page', {}], ['type', { ref: { $: 'Note' }, text: 'gone' }]); check('type will not wipe a document', r.bad && (await g('e.innerText')).includes('Buy milk'), r);
  r = await run(['write', { where: 'cursor', text: ' Now.' }]); check('writes at the cursor', (await g('e.innerText')).includes('two Now.'), await g('e.innerText') + r.t); r = await run(['press', { key: 'Mod+Z' }]); await wait(200); check('undo works', !(await g('e.innerText')).includes('two Now.'), await g('e.innerText'));
  r = await run(['read_page', {}], ['write', { ref: { $: 'Message the group' }, text: 'line one\nline two' }]); check('never sends from a chat box', await g('!window.sent') && (await g('chat.innerText')).includes('line two'), r);
  await js(`(Assist.ask('RUN '+${JSON.stringify(JSON.stringify([['press', { key: 'Mod+Enter' }]]))}),0)`); check('asks before a shortcut that sends', await until(`!!$('#ai-log .askc .btn:not(.pri)')`, 6000) && await g('!window.sent'), ''); await js(`$('#ai-log .askc .btn:not(.pri)').click()`); await idle(); check('and no means no', await g('!window.sent'), '');
  // forms and boxes
  await js(`navigate(null,'${U}/form')`); await wait(800); g = c => guest().then(x => x.executeJavaScript(c)); r = await run(['read_page', {}], ['fill_form', { fields: [{ ref: { $: 'Search box' }, text: 'otters' }, { ref: { $: 'Message' }, text: 'Hi' }, { ref: { $: 'Password' }, text: 'nope' }] }]); check('fills in a form, but no passwords', await g(`document.querySelector('[name=q]').value==='otters' && msg.value==='Hi' && pw.value===''`) && r.t.includes('These did not work'), r);
  r = await run(['write', { text: 'Second line' }]); check('adds to a text box', await g(`msg.value==='Hi\\nSecond line'`), await g('msg.value') + r.t); r = await run(['read_page', {}]); await g('msg.focus(),msg.setSelectionRange(0,2)'); r = await run(['read_page', {}]); check('knows what the person selected', r.t.includes('The person has selected: “Hi”'), r);
  r = await run(['wait_for', { text: 'no such thing', seconds: 1 }]); check('waits, and says if it never came', r.t.includes('did not show up'), r);
  // a spreadsheet
  g = await go('sheet', 800); r = await run(['fill_cells', { start: 'A3', rows: [['App', '2'], ['Pear', '=B3*2']] }]); d = await g('cells'); check('fills in cells, without what the sheet adds itself', d.A3 === 'App' && d.B3 === '2' && d.A4 === 'Pear' && d.B4 === '=B3*2' && d.A2 === 'Apple', d); await shot('sheet');
  r = await run(['look_at_page', {}], ['click', { x: 40, y: 120 }]); check('clicks a place in the picture', !r.bad, r);
};
