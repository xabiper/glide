// The Glide account against a pretend Google: two computers, bad moments and all. Run: node test/sync-unit.js
const { Sync, HOSTS } = require('../src/sync'), fs = require('fs'), os = require('os'), path = require('path'); let bad = 0, n = 0;
const ok = (t, v, x = '') => { n++; if (!v) { bad++; console.log('FAIL', t, x); } };
(async () => {
  const G = await require('./pretend-google')(); Object.assign(HOSTS, G.hosts); const safe = { isEncryptionAvailable: () => true, encryptString: s => Buffer.from([...s].reverse().join('')), decryptString: b => [...b.toString()].reverse().join('') };
  const L = s => s.split('').map(k => ({ k })), S = l => (l || []).map(x => x.k).join(''), plain = { music: { vals: {}, lists: { likes: [] } }, marks: { vals: {}, lists: { bookmarks: L('d') } } };
  const PC = (o = {}) => { const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'glide-sync-')), s = new Sync({ folder, safe, app: { id: 'glide-id', secret: 'not-a-secret' }, open: u => fetch(u).then(r => r.text()).then(t => { pc.page = t; }) }), pc = { s, folder, likes: '', marks: 'd', theme: 'system',
    snap: () => ({ parts: { music: { vals: {}, lists: { likes: L(pc.likes) } }, marks: { vals: { theme: pc.theme }, lists: { bookmarks: L(pc.marks) } } }, plain: { ...plain, marks: { ...plain.marks, vals: { theme: 'system' } } } }),
    sync: async (x = {}) => { const r = await s.sync({ ...pc.snap(), ...x }); if (r.error || x.crash) return r; pc.likes = S(r.parts.music?.lists.likes); pc.marks = S(r.parts.marks.lists.bookmarks); pc.theme = r.parts.marks.vals.theme; s.done(r.rev); return r; }, ...o }; return pc; };
  const kind = p => p.then(() => 'fine', e => e.kind);

  const a = PC(), b = PC(); a.likes = 'xyz'; a.marks = 'me'; a.theme = 'dark';
  const st = await a.s.signIn(); await new Promise(r => setTimeout(r, 80)); ok('signed in', st.on && st.who.name === 'Sam Lee' && !st.other); ok('says so in the browser', a.page.includes('You’re signed in')); const disk = fs.readFileSync(path.join(a.folder, 'sync.json'), 'utf8'); ok('the key is not readable on disk', !/rt\d/.test(disk) && (fs.statSync(path.join(a.folder, 'sync.json')).mode & 0o77) === 0 || process.platform === 'win32');
  await a.sync(); ok('everything is in the account', S(G.doc().parts.music.lists.likes) === 'xyz' && G.doc().parts.marks.vals.theme === 'dark');
  await b.s.signIn(); await b.sync(); ok('a new computer gets it all', b.likes === 'xyz' && b.theme === 'dark'); ok('and leaves its own defaults behind', b.marks === 'me', b.marks);
  const puts = G.puts; await a.sync(); await b.sync(); ok('nothing new, nothing sent', G.puts === puts);
  a.likes = 'nxyz'; b.likes = 'xz'; await a.sync(); await b.sync(); await a.sync(); ok('added here and removed there', a.likes === 'nxz' && b.likes === 'nxz', a.likes + ' ' + b.likes);
  // both save in the same moment: the other one's file lands on top
  a.likes = 'pnxz'; b.likes = 'qnxz'; G.before = (D, id) => { G.hold = D[id]; }; await a.sync(); { const [id] = Object.keys(G.drives.sam); G.drives.sam[id] = G.hold; } await b.sync(); await a.sync(); await b.sync(); ok('saved over each other: nothing lost', a.likes === b.likes && [...'pqnxz'].every(k => a.likes.includes(k)), a.likes + ' ' + b.likes);
  // it stops halfway: sent, but the window never kept it
  a.likes = 'r' + a.likes; await a.sync(); const before = b.likes; await b.sync({ crash: true }); ok('stopped halfway', b.likes === before); await b.sync(); ok('and still right afterwards', b.likes === a.likes, b.likes);
  // the store was lost or emptied by accident
  const all = a.likes; b.likes = ''; await b.sync({ marks: { music: false } }); await a.sync(); ok('a lost file does not empty the account', a.likes === all && b.likes === all, b.likes); b.likes = ''; await b.sync(); await a.sync(); ok('but emptying it yourself does', a.likes === '');
  a.likes = 'abc'; await a.sync(); await b.sync();
  G.down = true; a.likes = 'zabc'; ok('no internet: says so', (await a.sync()).error === 'offline' && a.likes === 'zabc'); G.down = false; await a.sync(); ok('and catches up', S(G.doc().parts.music.lists.likes) === 'zabc');
  G.full = true; a.likes = 'yzabc'; ok('Drive is full: says so', (await a.sync()).error === 'full'); G.full = false; await a.sync(); await b.sync(); ok('fine again', b.likes === 'yzabc');
  G.life = 1; a.s.access = null; a.likes = 'abc'; await a.sync(); a.likes = 'ab'; await a.sync(); ok('gets a new key when the old one is over', S(G.doc().parts.music.lists.likes) === 'ab'); G.life = 3600;
  for (const k of Object.keys(G.keys)) if (/^at/.test(k)) delete G.keys[k]; a.likes = 'abq'; await a.sync(); ok('also when Google drops it early', S(G.doc().parts.music.lists.likes) === 'abq');
  await b.sync(); b.s.use('music', false); b.likes = 'only-b'; const r = await b.s.sync(b.snap()); b.s.done(r.rev); ok('a part that is off stays off', !r.parts.music && S(G.doc().parts.music.lists.likes) === 'abq'); b.s.use('music', true); b.likes = 'k'; await b.sync(); ok('back on: both together', [...'abqk'].every(k => b.likes.includes(k)), b.likes);
  const again = new Sync({ folder: a.folder, safe, app: { id: 'glide-id', secret: 'not-a-secret' }, open: () => {} }); ok('still signed in after a restart', again.state().on && !again.state().again && again.token === a.s.token);
  // somebody else on this computer
  await b.s.signOut(); ok('signed out, and Google knows', !b.s.state().on && G.revoked.length === 1 && !fs.readFileSync(path.join(b.folder, 'sync.json'), 'utf8').includes('Sam')); G.who = 'kim'; const o = await b.s.signIn(); ok('notices it is another account', o.other === true); const mine = b.likes; await b.sync({ only: true }); ok('only what is Kim’s', b.likes === '' && !G.doc('kim').parts.music.lists.likes.length && mine, b.likes); ok('Sam’s is untouched', S(G.doc('sam').parts.music.lists.likes).includes('q'));
  // things people do
  const c = PC(); G.no = true; ok('said no at Google', await kind(c.s.signIn()) === 'cancelled'); await new Promise(r => setTimeout(r, 80)); ok('told in the browser', c.page.includes('Not signed in')); G.no = false; G.box = false; ok('left the box empty', await kind(c.s.signIn()) === 'drive' && !c.s.state().on); G.box = true;
  const d = PC(); d.s.open = () => {}; const p = kind(d.s.signIn()); await new Promise(r => setTimeout(r, 60)); ok('waiting', d.s.state().waiting); ok('a stranger can’t finish it', (await fetch(d.s.back + '/?code=evil&state=guess')).status === 404 && d.s.state().waiting); d.s.cancel(); ok('and stop waiting', await p === 'cancelled' && !d.s.state().waiting);
  G.who = 'sam'; await c.s.signIn(); G.keys = {}; const z = await c.sync(); ok('access taken away at Google: asks to sign in again', z.error === 'again' && c.s.state().again); await c.s.signIn(); ok('and it works again', !(await c.sync()).error && !c.s.state().again);
  G.drives.sam.extra = JSON.stringify({ v: 1, rev: 'other', seen: [], parts: { music: { vals: {}, lists: { likes: L('w') } } } }); await c.sync(); ok('two files become one', Object.keys(G.drives.sam).length === 1 && c.likes.includes('w')); G.drives.sam[Object.keys(G.drives.sam)[0]] = JSON.stringify({ v: 2 }); ok('made by a newer Glide: hands off', (await c.sync()).error === 'old');
  G.drives.sam[Object.keys(G.drives.sam)[0]] = JSON.stringify({ v: 1, rev: 'x1', seen: [], parts: {} }); await c.sync(); await c.s.erase(); ok('erased from Google', !Object.keys(G.drives.sam).length && !c.s.state().on);
  ok('without an id there is no button', !new Sync({ folder: a.folder, safe, open() {} }).state().ready); console.log(bad ? `${bad} of ${n} broken` : `${n} account checks passed`); G.close(); process.exit(bad ? 1 : 0);
})();
