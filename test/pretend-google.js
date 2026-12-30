'use strict';
// A pretend Google for the tests: signing in, keys, and a Drive with one hidden folder per person.
const http = require('http'), crypto = require('crypto');
module.exports = async () => {
  const G = { people: { sam: { sub: '100', name: 'Sam Lee', email: 'sam@mail.test' }, kim: { sub: '200', name: 'Kim', email: 'kim@mail.test' } }, who: 'sam', drives: {}, keys: {}, codes: {}, log: [], down: false, full: false, box: true, life: 3600, n: 0, puts: 0, revoked: [] };
  const srv = http.createServer(async (q, r) => {
    const body = Buffer.concat(await q.toArray()).toString(), u = new URL(q.url, 'http://x'), send = (c, v, h = {}) => { r.writeHead(c, { 'content-type': 'application/json', connection: 'close', ...h }); r.end(typeof v === 'string' ? v : JSON.stringify(v)); }; G.log.push(q.method + ' ' + u.pathname); if (G.down) return q.socket.destroy();
    const f = new URLSearchParams(body), p = u.searchParams;
    if (u.pathname === '/sign') { const code = 'c' + ++G.n; G.codes[code] = { who: G.who, challenge: p.get('code_challenge'), back: p.get('redirect_uri') }; return send(302, '', { location: `${p.get('redirect_uri')}/?${new URLSearchParams(G.no ? { error: 'access_denied', state: p.get('state') } : { code, state: p.get('state') })}` }); }
    if (u.pathname === '/token') {
      if (f.get('client_id') !== 'glide-id' || f.get('client_secret') !== 'not-a-secret') return send(401, { error: 'invalid_client' }); let who;
      if (f.get('grant_type') === 'refresh_token') { who = G.keys[f.get('refresh_token')]; if (!who) return send(400, { error: 'invalid_grant' }); }
      else { const c = G.codes[f.get('code')]; delete G.codes[f.get('code')]; if (!c || crypto.createHash('sha256').update(f.get('code_verifier')).digest('base64url') !== c.challenge || f.get('redirect_uri') !== c.back) return send(400, { error: 'invalid_grant' }); who = c.who; }
      const at = 'at' + ++G.n; G.keys[at] = who; const v = { access_token: at, expires_in: G.life, scope: 'openid email ' + (G.box ? 'https://www.googleapis.com/auth/drive.appdata' : '') }; if (f.get('grant_type') !== 'refresh_token') { v.refresh_token = 'rt' + ++G.n; G.keys[v.refresh_token] = who; v.id_token = 'x.' + Buffer.from(JSON.stringify({ aud: 'glide-id', ...G.people[who] })).toString('base64url') + '.x'; } return send(200, v);
    }
    if (u.pathname === '/revoke') { G.revoked.push(f.get('token')); delete G.keys[f.get('token')]; return send(200, {}); }
    const who = G.keys[(q.headers.authorization || '').replace('Bearer ', '')]; if (!who) return send(401, { error: { errors: [{ reason: 'authError' }] } }); const D = G.drives[who] ||= {}, id = u.pathname.split('/').pop();
    if (u.pathname === '/drive/v3/files') return p.get('spaces') === 'appDataFolder' ? send(200, { files: Object.entries(D).map(([id, b]) => ({ id, size: String(b.length) })) }) : send(403, { error: { errors: [{ reason: 'insufficientFilePermissions' }] } });
    if (u.pathname.startsWith('/upload/')) { if (G.full) return send(403, { error: { errors: [{ reason: 'storageQuotaExceeded' }] } }); G.puts++; if (q.method === 'PATCH') { if (G.before) { const b = G.before; G.before = null; b(D, id); } if (!D[id]) return send(404, {}); D[id] = body; return send(200, { id }); } const bits = body.split(/\r\n--glide|--glide/), meta = JSON.parse(bits[1].split('\r\n\r\n')[1]); if (meta.parents[0] !== 'appDataFolder') return send(403, {}); const n = 'f' + ++G.n; D[n] = bits[2].split('\r\n\r\n')[1]; return send(200, { id: n }); }
    if (!D[id]) return send(404, {}); if (q.method === 'DELETE') { delete D[id]; return send(200, {}); } return send(200, D[id]);
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const U = `http://127.0.0.1:${srv.address().port}`; G.hosts = { sign: U + '/sign', token: U + '/token', revoke: U + '/revoke', drive: U }; G.close = () => srv.close(); G.doc = (who = 'sam') => { const l = Object.values(G.drives[who] || {}); return l.length ? JSON.parse(l[0]) : null; }; return G;
};
