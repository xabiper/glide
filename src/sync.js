'use strict';
/* Your Glide account. You sign in with Google, in your normal browser window, and what you made in Glide is kept in one file in your own Google
   Drive, in the hidden folder Google gives each app. There is no Glide server: nobody but you can open that file, and Glide can't see anything
   else in your Drive. What is never in it: passwords, cookies, what you typed on websites, incognito, and what the assistant may do.
   How two computers come together is in ui/merge.js. */
const http = require('http'), crypto = require('crypto'), fs = require('fs'), path = require('path'), os = require('os'), Merge = require('../ui/merge');
const HOSTS = { sign: 'https://accounts.google.com/o/oauth2/v2/auth', token: 'https://oauth2.googleapis.com/token', revoke: 'https://oauth2.googleapis.com/revoke', drive: 'https://www.googleapis.com' }; // tests put a pretend Google here
const SCOPE = 'https://www.googleapis.com/auth/drive.appdata', NAME = 'glide.json', PARTS = { music: true, marks: true, look: true, notes: true, history: false }, MOST = 30e6;
const oops = (kind, m) => Object.assign(new Error(m || kind), { kind }), b64 = b => b.toString('base64url'), text = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';

class Sync {
  // folder: Glide's own data. safe: Electron's safeStorage. open: shows a page in the browser. app: { id, secret }, how Google knows Glide
  constructor({ folder, safe, open, app, tell }) {
    Object.assign(this, { folder, safe, open, app, tell: tell || (() => {}), busy: null, waiting: null, access: null, phase: 'idle', error: '' }); this.me = this.read('sync.json') || {}; this.bases = null;
  }
  file(n) { return path.join(this.folder, n); }
  read(n) { try { return JSON.parse(fs.readFileSync(this.file(n), 'utf8')); } catch { return null; } }
  write(n, v) { fs.mkdirSync(this.folder, { recursive: true }); fs.writeFileSync(this.file(n) + '.tmp', JSON.stringify(v), { mode: 0o600 }); fs.renameSync(this.file(n) + '.tmp', this.file(n)); }
  get on() { return !!(this.me.sub && this.token); }
  get token() { if (this._tok !== undefined) return this._tok; try { this._tok = this.me.tok ? this.safe.decryptString(Buffer.from(this.me.tok, 'base64')) : ''; } catch { this._tok = ''; } return this._tok; }
  state() { const { sub, name, email, pic, at, parts } = this.me; return { ready: !!this.app?.id, on: !!sub, again: !!sub && (!this.token || this.error === 'again'), who: sub ? { name, email, pic } : null, at: at || 0, parts: { ...PARTS, ...parts }, phase: this.phase, error: this.error, waiting: !!this.waiting }; }
  say(phase, error = '') { this.phase = phase; this.error = error; this.tell(this.state()); }

  /* ---------- signing in: Google shows its own page, and hands Glide a key through this computer ---------- */
  async signIn() {
    if (!this.app?.id) throw oops('setup'); if (!this.safe.isEncryptionAvailable()) throw oops('keychain'); this.cancel(); const verifier = b64(crypto.randomBytes(48)), state = b64(crypto.randomBytes(24)); let server, timer;
    const page = (r, code, t, s) => { r.writeHead(code, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', connection: 'close', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'", 'referrer-policy': 'no-referrer' }); r.end(`<!doctype html><meta name="viewport" content="width=device-width"><title>${t}</title><style>html{color-scheme:light dark}body{margin:0;height:100vh;display:grid;place-content:center;text-align:center;font:17px/1.5 system-ui;background:light-dark(#f4f6fa,#14161d);color:light-dark(#1c2230,#eef1f8)}h1{font-size:30px;letter-spacing:-.02em;margin:0 0 6px}p{margin:0;opacity:.65}</style><h1>${t}</h1><p>${s}</p>`); };
    const code = await new Promise((yes, no) => {
      const stop = this.waiting = e => { no(e || oops('cancelled')); };
      server = http.createServer((q, r) => {
        const u = new URL(q.url, 'http://127.0.0.1'), p = u.searchParams; if (q.method !== 'GET' || u.pathname !== '/' || p.get('state') !== state) return page(r, 404, 'Nothing here', 'This page is only for signing in to Glide.');
        if (p.get('error') || !p.get('code')) { page(r, 200, 'Not signed in', 'You can close this tab and go back to Glide.'); return no(oops(p.get('error') === 'access_denied' ? 'cancelled' : 'google', p.get('error') || '')); }
        page(r, 200, 'You’re signed in', 'You can close this tab and go back to Glide.'); yes(p.get('code'));
      }).on('error', no).listen(0, '127.0.0.1', () => {
        this.back = `http://127.0.0.1:${server.address().port}`; timer = setTimeout(() => stop(oops('late')), 6e5); this.tell(this.state());
        const q = new URLSearchParams({ client_id: this.app.id, redirect_uri: this.back, response_type: 'code', scope: 'openid email profile ' + SCOPE, code_challenge: b64(crypto.createHash('sha256').update(verifier).digest()), code_challenge_method: 'S256', state, prompt: 'select_account' });
        Promise.resolve(this.open(HOSTS.sign + '?' + q)).catch(no);
      });
    }).finally(() => { clearTimeout(timer); server?.close(); this.waiting = null; });
    const t = await this.ask(HOSTS.token, { code, code_verifier: verifier, redirect_uri: this.back, grant_type: 'authorization_code' });
    if (!String(t.scope || '').split(' ').includes(SCOPE)) { if (t.refresh_token) this.forget(t.refresh_token); throw oops('drive'); } // the box for the Drive folder was left empty
    let me; try { me = JSON.parse(Buffer.from(t.id_token.split('.')[1], 'base64url').toString()); } catch { me = null; } // came straight from Google over a safe line, so there is nothing to doubt
    if (!me?.sub || me.aud !== this.app.id || !t.refresh_token) throw oops('google');
    const was = this.me.last || ''; this.me = { sub: String(me.sub), name: text(me.name, 80), email: text(me.email, 200), pic: /^https:\/\/[\w-]+\.googleusercontent\.com\//.test(me.picture || '') ? me.picture : '', tok: this.safe.encryptString(t.refresh_token).toString('base64'), parts: this.me.parts || {}, at: 0, last: this.tag(me.sub) };
    this._tok = t.refresh_token; this.keep(t); this.bases = was === this.me.last ? null : []; if (was !== this.me.last) this.write('sync-base.json', []); this.write('sync.json', this.me); this.say('idle'); return { ...this.state(), other: !!was && was !== this.me.last };
  }
  tag(sub) { return crypto.createHash('sha256').update('glide' + sub).digest('hex').slice(0, 16); } // remembers which account this computer used before, without keeping it
  cancel() { this.waiting?.(); }
  keep(t) { this.access = { token: t.access_token, till: Date.now() + (t.expires_in || 3600) * 1000 - 120000 }; }
  async ask(url, form) {
    let r; try { r = await fetch(url, { method: 'POST', body: new URLSearchParams({ client_id: this.app.id, ...(this.app.secret ? { client_secret: this.app.secret } : {}), ...form }), signal: AbortSignal.timeout(20000) }); } catch { throw oops('offline'); }
    const v = await r.json().catch(() => ({})); if (!r.ok) throw oops(v.error === 'invalid_grant' ? 'again' : r.status >= 500 || r.status === 429 ? 'offline' : 'google', v.error); return v;
  }
  async key() { if (!this.token) throw oops('again'); if (!this.access || Date.now() > this.access.till) this.keep(await this.ask(HOSTS.token, { refresh_token: this.token, grant_type: 'refresh_token' })); return this.access.token; }
  forget(token) { return fetch(HOSTS.revoke, { method: 'POST', body: new URLSearchParams({ token }), signal: AbortSignal.timeout(8000) }).then(r => r.ok, () => false); }
  async signOut() { this.cancel(); const t = this.token; await this.busy?.catch(() => {}); this.me = { last: this.me.last, parts: this.me.parts }; this._tok = ''; this.access = this.pending = null; this.bases = null; this.write('sync.json', this.me); this.say('idle'); if (t) await this.forget(t); return this.state(); }

  /* ---------- the file in Drive ---------- */
  async call(way, url, o = {}, again) {
    let r; try { r = await fetch(HOSTS.drive + url, { method: way, ...o, headers: { ...o.headers, authorization: 'Bearer ' + await this.key() }, signal: AbortSignal.timeout(45000) }); } catch (e) { throw e.kind ? e : oops('offline'); }
    if (r.status === 401 && !again) { this.access = null; return this.call(way, url, o, true); } if (r.ok) return r;
    const why = (await r.json().catch(() => null))?.error?.errors?.[0]?.reason || ''; throw oops(r.status === 401 ? 'again' : /quota/i.test(why) && !/rate/i.test(why) ? 'full' : /insufficient|accessNotConfigured/i.test(why) ? 'drive' : r.status === 404 ? 'gone' : 'offline', why);
  }
  async files() { const q = new URLSearchParams({ spaces: 'appDataFolder', q: `name='${NAME}' and trashed=false`, orderBy: 'createdTime', fields: 'files(id,size)', pageSize: '20' }); return (await (await this.call('GET', '/drive/v3/files?' + q)).json()).files || []; }
  async get(f) { if (+f.size > MOST) throw oops('big'); const v = await (await this.call('GET', `/drive/v3/files/${encodeURIComponent(f.id)}?alt=media`)).json().catch(() => null); return v && v.v === 1 && v.parts && typeof v.parts === 'object' && typeof v.rev === 'string' ? { ...v, seen: Array.isArray(v.seen) ? v.seen : [] } : v && v.v > 1 ? Promise.reject(oops('old')) : null; }
  put(id, doc) {
    const body = JSON.stringify(doc); if (id) return this.call('PATCH', `/upload/drive/v3/files/${encodeURIComponent(id)}?uploadType=media`, { body, headers: { 'content-type': 'application/json' } });
    const edge = 'glide' + b64(crypto.randomBytes(12)); return this.call('POST', '/upload/drive/v3/files?uploadType=multipart', { headers: { 'content-type': 'multipart/related; boundary=' + edge }, body: `--${edge}\r\ncontent-type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: NAME, parents: ['appDataFolder'] })}\r\n--${edge}\r\ncontent-type: application/json\r\n\r\n${body}\r\n--${edge}--` });
  }
  async erase() { for (const f of await this.files()) await this.call('DELETE', '/drive/v3/files/' + encodeURIComponent(f.id)); return this.signOut(); }

  /* ---------- one round: what is here and what is there become the same. The window gets the outcome, and says when it has kept it ---------- */
  // mine: { parts, plain: what a brand new Glide has, marks: { part: is this the store we last synced? }, only: take the account's things instead of adding ours }
  sync(mine) { return this.busy ||= this.round(mine).then(r => { this.say('idle'); return r; }, e => { const k = e.kind || 'google'; if (!e.kind) console.log('sync', e.message); this.say('idle', k); return { error: k }; }).finally(() => { this.busy = null; }); }
  async round({ parts: here, plain = {}, marks = {}, only = false }) {
    if (!this.me.sub) throw oops('off'); this.say('busy'); const use = { ...PARTS, ...this.me.parts }; here = Object.fromEntries(Object.entries(here).filter(([k]) => use[k]));
    const found = await this.files(); let doc = null, first = null; const more = [];
    for (const f of found) { const d = await this.get(f).catch(e => { if (e.kind === 'gone') return null; throw e; }); if (!doc) { first = f; doc = d; } else { more.push(f); if (d) doc = { ...doc, parts: Merge.parts({}, doc.parts, d.parts), seen: [...new Set([...doc.seen, d.rev, ...d.seen])] }; } } // two computers started at the same moment: one file is left
    this.bases ||= this.read('sync-base.json') || []; const base = doc && this.bases.find(b => b.rev === doc.rev || doc.seen.includes(b.rev)), theirs = doc?.parts || {}, out = {};
    for (const p of new Set([...Object.keys(here), ...Object.keys(theirs)])) {
      if (!here[p]) { out[p] = theirs[p]; continue; } if (!theirs[p]) { out[p] = only ? plain[p] || here[p] : here[p]; continue; }
      const known = !only && base?.parts[p] && marks[p] !== false; // a store that was emptied or lost must not empty the account
      out[p] = only ? { vals: { ...plain[p]?.vals, ...theirs[p].vals }, lists: { ...plain[p]?.lists, ...theirs[p].lists } } : Merge.parts({ p: known ? base.parts[p] : plain[p] }, { p: here[p] }, { p: theirs[p] }, !known).p;
    }
    let rev = doc?.rev; if (!doc || more.length || !Merge.same(out, theirs)) { rev = b64(crypto.randomBytes(9)); await this.put(first?.id, { v: 1, rev, seen: doc ? [doc.rev, ...doc.seen].slice(0, 60) : [], at: Date.now(), by: os.hostname().replace(/\.local$/, '').slice(0, 40), parts: out }); for (const f of more) await this.call('DELETE', '/drive/v3/files/' + encodeURIComponent(f.id)).catch(() => {}); }
    const mineNow = Object.fromEntries(Object.entries(out).filter(([k]) => use[k])); this.pending = { rev, parts: mineNow }; return { rev, parts: mineNow, changed: !Merge.same(mineNow, here), first: !base };
  }
  // the window has everything on disk now: from here on, a thing that is missing here was removed here
  done(rev) { const p = this.pending; if (!p || p.rev !== rev || !this.me.sub) return false; this.pending = null; this.bases = [p, ...this.bases.filter(b => b.rev !== rev)].slice(0, 4); this.write('sync-base.json', this.bases); this.me.at = Date.now(); this.write('sync.json', this.me); this.tell(this.state()); return true; }
  use(part, yes) { if (part in PARTS) { (this.me.parts ||= {})[part] = !!yes; this.write('sync.json', this.me); if (!yes) { this.bases = (this.bases || this.read('sync-base.json') || []).map(b => { const { [part]: _x, ...rest } = b.parts; return { ...b, parts: rest }; }); this.write('sync-base.json', this.bases); } } return this.state(); }
}
module.exports = { Sync, HOSTS, PARTS, SCOPE };
