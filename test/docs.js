// The assistant writing in documents: editors like Word (in a frame from another site), and Google Docs (only a picture).
const fs = require('fs'), path = require('path');
module.exports = async ({ app, js, cmd, shot, ok, wait, U, guest }) => {
  const file = path.join(app.getPath('userData'), 'assistant/room/results.json'), res = () => { try { return JSON.parse(fs.readFileSync(file)); } catch { return []; } };
  const until = async (c, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await js(c)) return true; await wait(100); } return false; }, idle = () => until('!Assist.busy', 40000);
  const run = async (...l) => { await js(`(Assist.ask('RUN '+${JSON.stringify(JSON.stringify(l))}),0)`); await wait(150); await idle(); const r = res().at(-1); return { bad: r[1], t: String(r[2]) }; }, go = async (n, ms = 1100) => { await js(`navigate(null,'${U}/doc-${n}')`); await wait(ms); const g = await guest(); return c => g.executeJavaScript(c); };
  const inside = async c => { const g = await guest(), f = g.mainFrame.framesInSubtree.find(f => f.url.includes('wordframe')); return f.executeJavaScript(c); }, html = () => inside(`document.querySelector('#WACViewPanel_EditingElement').innerHTML`), check = (t, v, r) => ok(t, v || (console.log(t, '->', String(typeof r === 'object' ? JSON.stringify(r) : r).slice(0, 900)), false));
  await js('(S.settings.intro=false)'); await wait(1800); cmd('assistant'); await wait(500);
  // like Word
  await go('word'); let r = await run(['read_page', {}]); check('reads a document inside a frame', r.t.includes('The mill by the river was built in 1820.') && /\[1\d{5}\] button "Bold"/.test(r.t), r);
  r = await run(['write', { text: '# The flood\n\nWater came in **March** and stayed.\n\n- boats\n- sandbags\n\nThen it was over.' }]); let h = await html(); check('writes at the end like a person', !r.bad && r.t.includes('it is there') && h.includes('It closed after the flood.</p><h1>The flood</h1><p>Water came in <b>March</b> and stayed.</p><ul><li>boats</li><li>sandbags</li></ul><p>Then it was over.</p>'), h + r.t); await shot('word');
  r = await run(['write', { find: 'in 1820', text: 'in 1795' }]); h = await html(); check('replaces only the words it was told', !r.bad && h.startsWith('<p>The mill by the river was built in 1795.</p>') && h.includes('It closed after'), h + r.t);
  r = await run(['write', { find: 'the flood', where: 'before', text: 'that and ' }]); h = await html(); check('writes in the middle of a line', h.includes('It closed after that and the flood.'), h + r.t);
  r = await run(['select_text', { find: 'closed' }]); check('selects words', r.t.includes('“closed”') && await inside('getSelection().toString()') === 'closed', r); r = await run(['write', { where: 'selection', text: 'shut' }]); check('and replaces what is selected', (await html()).includes('It shut after'), r);
  r = await run(['write', { find: 'words that are nowhere', text: 'x' }]); check('says when the words are not there', r.bad && r.t.includes('not in the document'), r);
  r = await run(['read_page', {}], ['click', { ref: { $: 'Bold' } }]); check('clicks buttons inside a frame', !r.bad && await inside('bold') === true, r); await inside('bold=false');
  await js('target().wv.setZoomFactor(1.4)'); await wait(400); r = await run(['write', { text: 'Zoomed in.' }]); check('works zoomed in', (await html()).includes('<p>Zoomed in.</p>'), r); await js('target().wv.setZoomFactor(1)');
  await go('viewing'); r = await run(['write', { text: 'Hello there' }]); check('knows when it is only for viewing', r.bad && /Viewing/.test(r.t), r);
  // like Google Docs
  let g = await go('gdoc'); r = await run(['write', { text: '## Plan\n\n1. read\n2. think\n\nDone.' }]); let d = JSON.stringify(await g('doc')); check('writes where words are only a picture', d === JSON.stringify([{ k: 'p', t: 'My first line.' }, { k: 'h2', t: 'Plan' }, { k: 'ol', t: 'read' }, { k: 'ol', t: 'think' }, { k: 'p', t: 'Done.' }]), d + r.t); check('and looks at a picture to check', r.t.includes('image') && r.t.includes('check the picture'), r); await shot('gdoc');
  r = await run(['press', { key: 'Backspace', times: 5 }]); check('presses a key several times without asking', !r.bad && JSON.stringify(await g('doc')).endsWith('{"k":"p","t":""}]'), JSON.stringify(await g('doc')) + r.t);
};
