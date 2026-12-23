// The vault by itself, without a window: node test/vault-unit.js
const { Vault, generate, weak, siteOf } = require('../src/vault'), fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'glide-vault-')), file = path.join(dir, 'vault.json'); let t = 1e12, chain = 'A', finger = true;
const safe = { isAsyncEncryptionAvailable: async () => true, encryptStringAsync: async s => Buffer.from(chain + [...s].reverse().join('')), decryptStringAsync: async b => { const s = b.toString(); if (s[0] !== chain) throw new Error('other keychain'); return { result: [...s.slice(1)].reverse().join(''), shouldReEncrypt: false }; } };
const make = (o = {}) => new Vault({ file, safe, now: () => t, touch: async () => { if (!finger) throw new Error('no'); }, ...o }), clear = () => { for (const f of fs.readdirSync(dir)) fs.unlinkSync(path.join(dir, f)); };
const fails = async f => { try { await f(); } catch (e) { return e.message; } return ''; };
(async () => {
  let v = make(); assert.equal(v.status().exists, false); assert.match(await fails(() => v.create({ how: 'passcode', passcode: '123' })), /6/);
  const { recovery } = await v.create({ how: 'passcode', passcode: 'otter-42' }); assert.match(recovery, /^([0-9A-Z]{4}-){6}[0-9A-Z]{4}$/);
  const id = v.save({ url: 'https://www.shop.com/login', user: 'sam@example.com', password: 'Tr1cky!Horse-Zebra', note: 'red card' });
  const raw = fs.readFileSync(file, 'utf8'); for (const s of ['shop', 'sam@', 'Tr1cky', 'red card', 'otter']) assert(!raw.includes(s), s + ' is readable in the file'); if (process.platform !== 'win32') assert.equal(fs.statSync(file).mode & 0o777, 0o600);
  assert(!('password' in v.list()[0]) && !JSON.stringify(v.list()).includes('Tr1cky'), 'the list has no passwords'); assert.equal(v.reveal(id).password, 'Tr1cky!Horse-Zebra');
  // locked means locked
  v.lock(); for (const f of [() => v.list(), () => v.reveal(id), () => v.match('https://www.shop.com'), () => v.give(id, 'https://www.shop.com'), () => v.save({ url: 'https://a.com', password: 'x' }), () => v.remove(id), () => v.change({ how: 'none' })]) assert.equal(await fails(f), 'locked');
  v = make(); assert.equal(v.status().open, false); assert.equal((await v.unlock({ passcode: 'otter-43' })).error, 'Wrong passcode.'); assert.equal((await v.unlock({ touch: true })).ok, undefined); assert((await v.unlock({ passcode: 'otter-42' })).ok); assert.equal(v.list().length, 1);
  // a page only gets what belongs to it
  const at = u => v.match(u).map(m => m.exact); assert.deepEqual(at('https://www.shop.com/x'), [true]); assert.deepEqual(at('https://login.shop.com'), [false]); for (const u of ['http://www.shop.com/', 'https://shop.com.evil.test/', 'https://evilshop.com/', 'https://www.shop.co', 'data:text/html,x', 'junk']) { assert.deepEqual(at(u), [], u); assert(await fails(() => v.give(id, u)), u); }
  v.save({ url: 'https://me.github.io', user: 'a', password: 'Zq8!vvTTmmPPw' }); assert.deepEqual(at('https://you.github.io'), [], 'neighbours on a shared address'); assert.deepEqual(v.give(id, 'https://www.shop.com/'), { user: 'sam@example.com', password: 'Tr1cky!Horse-Zebra' }); assert.equal(siteOf('http://10.0.0.1/'), null); assert.equal(siteOf('http://127.0.0.1:80/x').origin, 'http://127.0.0.1');
  // known, changed or new
  assert.equal(v.compare('https://www.shop.com', 'SAM@example.com', 'Tr1cky!Horse-Zebra').is, 'same'); assert.equal(v.compare('https://www.shop.com', 'sam@example.com', 'other').id, id); assert.equal(v.compare('https://www.shop.com', 'kim', 'other').is, 'new'); assert.equal(v.compare('https://login.shop.com', '', 'x').is, 'new');
  v.save({ id, user: 'sam@example.com', password: 'N3w!Horse-Zebra-9' }); assert.equal(v.find(id).old[0], 'Tr1cky!Horse-Zebra'); const gone = v.remove(id); assert.equal(v.list().length, 1); v.putBack(gone); assert.equal(v.list().length, 2);
  v.never('https://bank.com/a'); assert(v.isNever('https://bank.com/b') && !v.isNever('https://x.com')); assert(!fs.readFileSync(file, 'utf8').includes('bank')); v.never('https://bank.com', false); assert(!v.isNever('https://bank.com'));
  // guessing gets slower and slower, also after a restart
  v.lock(); for (let i = 0; i < 5; i++) await v.unlock({ passcode: 'wrong' + i }); assert.equal((await v.unlock({ passcode: 'otter-42' })).wait, 30e3); v = make(); assert((await v.unlock({ passcode: 'otter-42' })).wait > 0, 'a restart does not help'); t += 30001; await v.unlock({ passcode: 'nope' }); assert.equal(v.status().wait, 60e3); t += 60001; assert((await v.unlock({ passcode: 'otter-42' })).ok); assert.equal(v.status().wait, 0);
  // a copied file is no use on another computer, except with the recovery code
  v.lock(); chain = 'B'; v = make(); assert((await v.unlock({ passcode: 'otter-42' })).lost); assert((await v.unlock({ recovery: recovery.toLowerCase().replace(/-/g, ' ') })).reset); const again = await v.reset({ how: 'touch', passcode: 'badger-77' }); assert.notEqual(again.recovery, recovery); v.lock(); assert((await v.unlock({ recovery })).error, 'the old recovery code is spent'); assert((await v.unlock({ passcode: 'badger-77' })).ok);
  // fingerprint
  v.lock(); finger = false; assert.match((await v.unlock({ touch: true })).error, /Fingerprint/); assert.equal(v.status().open, false); finger = true; assert((await v.unlock({ touch: true })).ok); assert.match((await v.change({ how: 'none', current: 'guess' })).error, /not right/); assert((await v.change({ how: 'none', current: 'badger-77' })).ok); v.lock(); assert((await v.unlock()).ok, 'no lock opens by itself'); assert.equal(v.f.pass, null); assert.equal(JSON.parse(fs.readFileSync(file + '.bak')).pass, null, 'the old passcode does not open the copy');
  // locks itself
  await v.change({ how: 'passcode', passcode: 'walrus-9' }); v.setLockMin(5); t += 4 * 60e3; assert(!v.idle()); t += 2 * 60e3; assert(v.idle()); assert.equal(v.status().open, false);
  // damage is noticed, and never overwritten
  const f = JSON.parse(fs.readFileSync(file)), ct = Buffer.from(f.data.ct, 'base64'); ct[3] ^= 1; f.data.ct = ct.toString('base64'); fs.writeFileSync(file, JSON.stringify(f)); v = make(); assert.match((await v.unlock({ passcode: 'walrus-9' })).error, /damaged/); fs.writeFileSync(file, '{"v":'); v = make(); assert(v.status().broken); assert(await fails(() => v.create({ how: 'none' }))); assert.equal(fs.readFileSync(file, 'utf8'), '{"v":');
  // without a keychain it still works, with a passcode only
  clear(); v = make({ safe: { isAsyncEncryptionAvailable: async () => false } }); assert(await fails(() => v.create({ how: 'none' }))); await v.create({ how: 'passcode', passcode: 'plain-pass' }); v.lock(); assert((await v.unlock({ passcode: 'plain-pass' })).ok);
  // strong ones
  const many = Array.from({ length: 400 }, () => generate()); assert.equal(new Set(many).size, 400); assert(many.every(p => p.length === 20 && /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p) && /[^\w]|_/.test(p) && !weak(p))); assert(/^[a-zA-Z]{12}$/.test(generate({ length: 12, digits: false, symbols: false }))); assert.equal(generate({ length: 3 }).length, 8); assert(['password1', '11111111', 'roblox2024', 'hello', 'aaaabbbbaaaabbbb'].every(weak)); assert(!weak('correct horse battery staple'));
  clear(); fs.rmdirSync(dir); console.log('vault: all good');
})().catch(e => { console.error(e); process.exit(1); });
