'use strict';
/* Passwords. Everything is encrypted with one random 256-bit key (AES-256-GCM), sites and names included. That key is itself only kept locked away:
   - with the passcode: scrypt makes guessing slow, and a second secret from the system keychain is mixed in, so a stolen file alone can't be guessed;
   - in the system keychain, when a fingerprint or nothing is asked for;
   - with the recovery code, shown once, for when the passcode is forgotten or the computer changes.
   Pages never talk to this file. Glide's own window gets passwords only one at a time, when somebody asks to see one. */
const crypto = require('crypto'), fs = require('fs'), path = require('path');
const { getDomain } = require('tldts-experimental');

const SCRYPT = { N: 1 << 17, r: 8, p: 1, maxmem: 256 * 1024 * 1024 }, AAD = 'glide-vault-1', FREE = 5;
const b64 = b => Buffer.from(b).toString('base64'), un64 = s => Buffer.from(String(s), 'base64');
const seal = (key, text, aad) => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key, iv).setAAD(Buffer.from(aad)), ct = Buffer.concat([c.update(text), c.final()]); return { iv: b64(iv), tag: b64(c.getAuthTag()), ct: b64(ct) }; };
const open = (key, s, aad) => { const d = crypto.createDecipheriv('aes-256-gcm', key, un64(s.iv), { authTagLength: 16 }).setAAD(Buffer.from(aad)).setAuthTag(un64(s.tag)); return Buffer.concat([d.update(un64(s.ct)), d.final()]); }; // throws when the key is wrong or a single byte was changed
const mix = (secret, salt, what) => Buffer.from(crypto.hkdfSync('sha256', secret, salt, 'glide ' + what, 32));
const slow = (pass, salt) => new Promise((ok, no) => crypto.scrypt(String(pass).normalize('NFKC'), salt, 32, SCRYPT, (e, k) => e ? no(e) : ok(k)));

/* ---- making passwords ---- */
const SETS = { lower: 'abcdefghijkmnopqrstuvwxyz', upper: 'ABCDEFGHJKLMNPQRSTUVWXYZ', digits: '23456789', symbols: '!@#$%^&*-_=+?.' }; // without l, I, O, 0 and 1, which look alike
function generate({ length = 20, digits = true, symbols = true } = {}) {
  const sets = [SETS.lower, SETS.upper, ...(digits ? [SETS.digits] : []), ...(symbols ? [SETS.symbols] : [])], n = Math.max(8, Math.min(64, length | 0)), all = sets.join(''), pick = s => s[crypto.randomInt(s.length)];
  const out = [...sets.map(pick), ...Array.from({ length: n - sets.length }, () => pick(all))]; for (let i = out.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [out[i], out[j]] = [out[j], out[i]]; } return out.join('');
}
const COMMON = /^(password|passw0rd|qwerty|azerty|abc|letmein|welcome|iloveyou|admin|dragon|monkey|football|minecraft|roblox|pokemon|sunshine|princess)[\d!@#$.]*$|^(\d)\2*$|^(?:0?1234567?8?9?0?|987654321)$/i;
const weak = p => { if (COMMON.test(p)) return true; const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^a-zA-Z\d]/].filter(r => r.test(p)).length, size = [0, 26, 40, 62, 80][kinds]; return new Set(p).size < 5 || p.length * Math.log2(size) < 50; };

/* ---- addresses ---- */
// Where a password belongs: the exact scheme, host and port. Only encrypted pages, or this computer itself.
function siteOf(url) {
  let u; try { u = new URL(url); } catch { return null; } const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname); if (u.protocol !== 'https:' && !(u.protocol === 'http:' && local)) return null;
  return { origin: u.origin, host: u.host, base: local ? u.host : getDomain(u.hostname, { allowPrivateDomains: true }) || u.host }; // someone.github.io and other.github.io are different sites
}

class Vault {
  // file: where it is kept. safe: Electron's safeStorage. touch: asks for a fingerprint, or null when there is no sensor.
  constructor({ file, safe, touch = null, now = Date.now }) { Object.assign(this, { file, safe, touch, now, key: null, box: null, f: null, used: 0, busy: false }); this.load(); }
  load() { try { this.f = JSON.parse(fs.readFileSync(this.file, 'utf8')); this.broken = this.f.v !== 1 || !this.f.data || !this.f.rec; } catch (e) { this.f = null; this.broken = e.code !== 'ENOENT'; } } // an unreadable file is never overwritten
  write(fresh) { fs.mkdirSync(path.dirname(this.file), { recursive: true }); const tmp = this.file + '.tmp', fd = fs.openSync(tmp, 'w', 0o600); try { fs.writeSync(fd, JSON.stringify(this.f)); fs.fsyncSync(fd); } finally { fs.closeSync(fd); } if (fs.existsSync(this.file)) fs.copyFileSync(fresh ? tmp : this.file, this.file + '.bak'); fs.renameSync(tmp, this.file); } // fresh: after a new passcode, the old one must not open the copy either
  keep() { this.f.data = seal(this.key, JSON.stringify(this.box), AAD); this.write(); }

  async ready() { if (this.hasKeychain === undefined) try { this.hasKeychain = await this.safe.isAsyncEncryptionAvailable() && (process.platform !== 'linux' || this.safe.getSelectedStorageBackend() !== 'basic_text'); } catch { this.hasKeychain = false; } return this; } // only asked for once passwords are used
  async hide(buf) { return b64(await this.safe.encryptStringAsync(b64(buf))); }
  async show(at, f = this.f) { const r = await this.safe.decryptStringAsync(un64(f[at])), buf = un64(r.result); if (r.shouldReEncrypt) f[at] = await this.hide(buf); return buf; } // the system wants it locked with its newest key: goes along with the next write
  status() { return { exists: !!this.f, broken: !!this.broken, open: !!this.key, how: this.f?.how || '', touch: !!this.touch && this.hasKeychain, keychain: this.hasKeychain, wait: Math.max(0, (this.f?.until || 0) - this.now()), lockMin: this.f?.lockMin ?? 10, count: this.box?.items.length ?? null }; }

  async passKey(pass, f) { const k = await slow(pass, un64(f.salt)); return mix(f.pep ? Buffer.concat([k, await this.show('pep', f)]) : k, un64(f.salt), 'passcode'); }
  recKey(code, f) { const c = String(code).toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1'); return mix(Buffer.from(c), un64(f.salt), 'recovery'); }
  async setLock(f, key, how, pass) {
    await this.ready();
    if (!['touch', 'passcode', 'none'].includes(how)) throw new Error('Pick how to open it.'); if (how !== 'none' && String(pass || '').length < 6) throw new Error('Use at least 6 characters.'); if (how !== 'passcode' && !this.hasKeychain) throw new Error('This computer has no safe place to keep the key, so use a passcode.'); if (how === 'touch' && !this.touch) throw new Error('There is no fingerprint sensor here.');
    f.how = how; f.dev = how === 'passcode' ? null : await this.hide(key); f.fails = 0; f.until = 0; if (how === 'none') { f.pass = null; return; }
    if (this.hasKeychain) f.pep = await this.hide(crypto.randomBytes(32)); else delete f.pep; f.pass = seal(await this.passKey(pass, f), key, 'passcode');
  }
  setRecovery(f, key) { const A = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', code = Array.from({ length: 28 }, () => A[crypto.randomInt(32)]).join(''); f.rec = seal(this.recKey(code, f), key, 'recovery'); return code.match(/.{4}/g).join('-'); } // 140 random bits: nobody guesses that

  async create({ how, passcode }) {
    if (this.f || this.broken) throw new Error('There already is a vault.'); const f = { v: 1, salt: b64(crypto.randomBytes(16)), lockMin: 10, never: [] }, key = crypto.randomBytes(32);
    await this.setLock(f, key, how, passcode); const recovery = this.setRecovery(f, key); if (this.f) throw new Error('There already is a vault.'); this.f = f; this.key = key; this.box = { items: [] }; this.used = this.now(); this.keep(); return { recovery };
  }
  opened(key) { const box = JSON.parse(open(key, this.f.data, AAD)); this.key = key; this.box = box; this.used = this.now(); if (this.f.fails || this.f.until) { this.f.fails = 0; this.f.until = 0; this.write(); } return true; }
  wrong() { this.f.fails = (this.f.fails || 0) + 1; if (this.f.fails >= FREE) this.f.until = this.now() + Math.min(3600e3, 30e3 * 2 ** (this.f.fails - FREE)); this.write(); }
  async unlock({ passcode, recovery, touch } = {}) {
    if (!this.f || this.broken) return { error: 'There is no vault to open.' }; if (this.key) return { ok: true }; if (this.busy) return { error: 'One moment.' }; this.busy = true;
    try {
      if (this.f.how === 'none') { try { return { ok: this.opened(await this.show('dev')) }; } catch { if (!recovery) return { error: 'The key is not in this computer’s keychain any more. Use your recovery code.', lost: true }; } }
      if (touch) { if (this.f.how !== 'touch' || !this.touch) return { error: 'Use your passcode.' }; try { await this.touch(); } catch { return { error: 'Fingerprint not recognised. Try again or use your passcode.' }; } try { return { ok: this.opened(await this.show('dev')) }; } catch { return { error: 'The key is not in this computer’s keychain any more. Use your passcode or recovery code.', lost: true }; } }
      const wait = (this.f.until || 0) - this.now(); if (wait > 0) return { error: 'Too many tries.', wait };
      let key; if (recovery) { try { key = open(this.recKey(recovery, this.f), this.f.rec, 'recovery'); } catch { this.wrong(); return { error: 'That recovery code is not right.', wait: this.status().wait }; } }
      else { if (!this.f.pass) return { error: 'Use your recovery code.' }; let k; try { k = await this.passKey(passcode, this.f); } catch { return { error: 'The key is not in this computer’s keychain any more. Use your recovery code.', lost: true }; } try { key = open(k, this.f.pass, 'passcode'); } catch { this.wrong(); return { error: 'Wrong passcode.', wait: this.status().wait }; } }
      return { ok: this.opened(key), reset: !!recovery };
    } catch { return { error: 'The vault file is damaged. A copy from before the last change is next to it.' }; } finally { this.busy = false; }
  }
  lock() { if (!this.key) return false; this.key.fill(0); this.key = null; this.box = null; return true; }
  need() { if (!this.key) throw new Error('locked'); this.used = this.now(); return this.box.items; }
  idle() { return this.key && this.f.how !== 'none' && this.f.lockMin && this.now() - this.used > this.f.lockMin * 60e3 ? this.lock() : false; }

  /* ---- what is inside ---- */
  find(id) { const x = this.need().find(x => x.id === id); if (!x) throw new Error('That one is gone.'); return x; }
  list() { const l = this.need(), n = new Map(); for (const x of l) n.set(x.password, (n.get(x.password) || 0) + 1); return l.map(({ password, note, ...x }) => ({ ...x, note: !!note, len: password.length, weak: weak(password), reused: n.get(password) > 1 })).sort((a, b) => a.name.localeCompare(b.name)); }
  reveal(id) { const { password, note } = this.find(id); return { password, note: note || '' }; }
  save({ id, url, name, user = '', password, note = '' }) {
    const l = this.need(), t = this.now(), cut = (s, n) => String(s ?? '').slice(0, n); if (!password || String(password).length > 1000) throw new Error('A password is needed.');
    const x = id ? this.find(id) : { id: crypto.randomUUID(), made: t }; const s = url !== undefined || !id ? siteOf(/^https?:\/\//i.test(url) ? url : 'https://' + String(url || '').trim()) : null; if ((url !== undefined || !id) && !s) throw new Error('That is not a web address passwords can be used on.');
    if (s) Object.assign(x, s); if (x.password !== password) { if (x.password) x.old = [x.password, ...(x.old || [])].slice(0, 5); x.password = String(password); x.changed = t; } Object.assign(x, { user: cut(user, 300).trim(), name: cut(name, 100).trim() || x.host.replace(/^www\./, ''), note: cut(note, 5000) }); if (!id) l.push(x); this.keep(); return x.id;
  }
  remove(id) { const x = this.find(id); this.box.items = this.box.items.filter(y => y !== x); this.keep(); return x; }
  putBack(x) { this.need().push(x); this.keep(); }
  // Accounts for a page: this exact address first, then the same site under another name (login.shop.com and www.shop.com).
  match(url) { const s = siteOf(url); if (!s) return []; return this.need().filter(x => x.origin === s.origin || x.base === s.base && x.origin.startsWith('https:') && s.origin.startsWith('https:')).map(x => ({ id: x.id, name: x.name, user: x.user, host: x.host, exact: x.origin === s.origin, last: x.last || 0 })).sort((a, b) => b.exact - a.exact || b.last - a.last); }
  // The one way a password leaves for a page. The address is checked again here, at the last moment.
  give(id, url) { if (!this.match(url).some(m => m.id === id)) throw new Error('That password belongs to another site.'); const x = this.find(id); x.last = this.now(); this.keep(); return { user: x.user, password: x.password }; }
  // Is this already known? 'same', 'update' with the entry it changes, or 'new'.
  compare(url, user, password) { const s = siteOf(url), l = this.need().filter(x => x.origin === s?.origin), u = (user || '').trim().toLowerCase(), at = l.find(x => x.user.toLowerCase() === u) || (!u && l.length === 1 ? l[0] : null) || l.find(x => !x.user && x.password === password); if (l.some(x => x.password === password && (!u || x.user.toLowerCase() === u))) return { is: 'same' }; return at ? { is: 'update', id: at.id, user: at.user } : { is: 'new' }; }

  /* ---- settings ---- */
  mark(host) { return crypto.createHash('sha256').update(this.f.salt + host).digest('base64').slice(0, 22); } // readable while locked, without saying which sites
  never(url, on = true) { const s = siteOf(url); if (!s || !this.f) return; const m = this.mark(s.host), l = (this.f.never || []).filter(x => x !== m); if (on) l.push(m); this.f.never = l; this.write(); }
  isNever(url) { const s = siteOf(url); return !!s && !!this.f?.never?.includes(this.mark(s.host)); }
  async change({ how, passcode, current }) { // a new way to open it. Somebody walking past an open vault can't do this without the passcode
    this.need(); if (this.f.pass && !(await this.check(current))) return { error: 'The current passcode is not right.', wait: this.status().wait }; const f = { ...this.f }; await this.setLock(f, this.key, how, passcode); this.f = f; this.write(true); return { ok: true };
  }
  async check(pass) { if ((this.f.until || 0) > this.now()) return false; try { open(await this.passKey(pass, this.f), this.f.pass, 'passcode'); return true; } catch { this.wrong(); return false; } }
  async reset({ how, passcode }) { this.need(); const f = { ...this.f }; await this.setLock(f, this.key, how, passcode); const recovery = this.setRecovery(f, this.key); this.f = f; this.write(true); return { recovery }; } // after the recovery code was used, which is then spent
  setLockMin(n) { this.need(); this.f.lockMin = [1, 5, 10, 30, 60, 0].includes(n) ? n : 10; this.write(); }
}
module.exports = { Vault, generate, weak, siteOf };
