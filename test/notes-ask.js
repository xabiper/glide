// Real Claude: does the assistant set Notes up from a normal sentence?   REAL_CLAUDE=1 node test/all.mjs notes-ask
module.exports = async ({ js, cmd, shot, ok, wait, U }) => {
  const until = async (c, ms = 30000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await js(c)) return true; await wait(150); } return false; };
  await js('(S.settings.intro=false)'); await wait(1800); await js(`openTab('${U}/captioned')`); await wait(1200); cmd('assistant'); await wait(600);
  await js(`(Assist.ask('take really short but in depth notes on this from 7 seconds to 26 seconds, mostly the oxygen part'),0)`);
  ok('sets it up', await until(`!!Notes.cur?.opt`)); const o = await js('Notes.cur.opt'); console.log('set:', JSON.stringify(o)); ok('with what was said', o.from === 7 && o.to === 26 && o.amount === 'Short' && o.depth === 'Deep' && /oxygen/i.test(o.focus)); ok('writes the notes', await until(`Notes.job.phase==='done'&&!!Notes.cur.md&&!Assist.busy`)); await wait(700); await shot('asked');
};
