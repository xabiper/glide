'use strict';
// Your own song files in Glide Music. The files stay where they are: Glide only remembers where, reads their names and covers, and plays them. Nothing is copied or sent anywhere.
const { app, dialog, nativeImage } = require('electron');
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { Readable } = require('stream');
const TYPES = { mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', flac: 'audio/flac', wav: 'audio/wav', ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg' }, kind = f => TYPES[path.extname(f).slice(1).toLowerCase()];
const store = () => path.join(app.getPath('userData'), 'music-files.json'); let known = null;
const all = () => { if (known) return known; try { known = new Map(Object.entries(JSON.parse(fs.readFileSync(store(), 'utf8'))).filter(([, v]) => typeof v === 'string')); } catch { known = new Map(); } return known; };
const write = () => { fs.writeFileSync(store() + '.tmp', JSON.stringify(Object.fromEntries(all()))); fs.renameSync(store() + '.tmp', store()); };

/* ---------- the name, artist and cover inside a file ---------- */
const clean = s => String(s || '').replace(/\0[\s\S]*$/, '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 200);
const sync = (b, o) => (b[o] & 127) << 21 | (b[o + 1] & 127) << 14 | (b[o + 2] & 127) << 7 | b[o + 3] & 127;
function words(b) { // text the way ID3 writes it: the first byte says how
  const k = b[0]; b = b.subarray(1); if (k === 0) return clean(b.toString('latin1')); if (k === 3) return clean(b.toString('utf8'));
  const flip = k === 2 || b[0] === 0xfe && b[1] === 0xff; if (b[0] === 0xfe && b[1] === 0xff || b[0] === 0xff && b[1] === 0xfe) b = b.subarray(2); b = Buffer.from(b.subarray(0, b.length & ~1)); return clean((flip ? b.swap16() : b).toString('utf16le'));
}
function id3(read) {
  const h = read(0, 10), out = {}; if (h.length < 10 || h.toString('latin1', 0, 3) !== 'ID3' || h[3] < 3) return out; const b = read(10, Math.min(sync(h, 6), 12e6)); let o = 0; if (h[5] & 64) o = h[3] === 4 ? sync(b, 0) : b.readUInt32BE(0) + 4;
  while (o + 10 < b.length) {
    const k = b.toString('latin1', o, o + 4), n = h[3] === 4 ? sync(b, o + 4) : b.readUInt32BE(o + 4); if (!/^[A-Z0-9]{4}$/.test(k) || n < 1 || o + 10 + n > b.length) break; const v = b.subarray(o + 10, o + 10 + n); o += 10 + n;
    if (k === 'TIT2') out.t = words(v); else if (k === 'TPE1') out.by = words(v); else if (k === 'TALB') out.al = words(v); else if (k === 'TLEN') out.d = Math.round(+words(v) / 1000) || 0;
    else if (k === 'APIC' && !out.pic) { let i = v.indexOf(0, 1) + 2; if (i < 2) continue; if (v[0] === 1 || v[0] === 2) { while (i + 1 < v.length && (v[i] || v[i + 1])) i += 2; i += 2; } else i = v.indexOf(0, i) + 1; if (i > 2) out.pic = v.subarray(i); }
  }
  return out;
}
function mp4(read, size) {
  const out = {}, kids = (from, to, f) => { let o = from, guard = 0; while (o + 8 <= to && guard++ < 4000) { const h = read(o, 16); if (h.length < 8) return; let n = h.readUInt32BE(0), s = 8; if (n === 1 && h.length === 16) { n = Number(h.readBigUInt64BE(8)); s = 16; } if (n === 0) n = to - o; if (n < s || o + n > to) return; f(h.toString('latin1', 4, 8), o + s, o + n); o += n; } };
  kids(0, size, (k, a, z) => k === 'moov' && kids(a, z, (m, b, y) => {
    if (m === 'mvhd') { const v = read(b, 32), big = v[0] === 1, r = v.readUInt32BE(big ? 20 : 12), d = big ? Number(v.readBigUInt64BE(24)) : v.readUInt32BE(16); out.d = r ? Math.round(d / r) : 0; }
    if (m === 'udta') kids(b, y, (e, c, x) => e === 'meta' && kids(c + 4, x, (i, p, q) => i === 'ilst' && kids(p, q, (n, r, w) => { const key = { '\xa9nam': 't', '\xa9ART': 'by', '\xa9alb': 'al', covr: 'pic' }[n]; if (key) kids(r, w, (u, g, l) => { if (u === 'data' && !out[key] && l - g > 8) { const v = read(g + 8, Math.min(l - g - 8, 12e6)); out[key] = key === 'pic' ? v : clean(v.toString('utf8')); } }); })));
  })); return out;
}
function flac(read) {
  const out = {}; if (read(0, 4).toString('latin1') !== 'fLaC') return out; let o = 4;
  for (let i = 0; i < 60; i++) {
    const h = read(o, 4); if (h.length < 4) break; const k = h[0] & 127, n = h.readUIntBE(1, 3), v = read(o + 4, n); o += 4 + n;
    if (k === 0 && v.length > 17) { const rate = v.readUIntBE(10, 3) >> 4, total = (v[13] & 15) * 2 ** 32 + v.readUInt32BE(14); out.d = rate ? Math.round(total / rate) : 0; }
    if (k === 4) { let p = 4 + v.readUInt32LE(0); const c = v.readUInt32LE(p); p += 4; for (let j = 0; j < c && p + 4 <= v.length; j++) { const l = v.readUInt32LE(p), s = v.toString('utf8', p + 4, p + 4 + l), e = s.indexOf('='); p += 4 + l; const key = { TITLE: 't', ARTIST: 'by', ALBUM: 'al' }[s.slice(0, e).toUpperCase()]; if (key) out[key] ||= clean(s.slice(e + 1)); } }
    if (k === 6 && !out.pic) { let p = 8 + v.readUInt32BE(4); p += 4 + v.readUInt32BE(p) + 16; out.pic = v.subarray(p + 4, p + 4 + v.readUInt32BE(p)); } if (h[0] & 128) break;
  }
  return out;
}
function wav(read) { const h = read(0, 44); return h.toString('latin1', 0, 4) === 'RIFF' && h.length === 44 && h.readUInt32LE(28) ? { d: Math.round((h.readUInt32LE(4) - 36) / h.readUInt32LE(28)) } : {}; }
function tags(f) {
  const fd = fs.openSync(f, 'r');
  try {
    const size = fs.fstatSync(fd).size, read = (o, n) => { const b = Buffer.alloc(Math.max(0, Math.min(n, size - o))); return b.subarray(0, b.length && fs.readSync(fd, b, 0, b.length, o)); }, x = path.extname(f).toLowerCase(); let t = {};
    try { t = x === '.m4a' ? mp4(read, size) : x === '.flac' ? flac(read) : x === '.wav' ? wav(read) : id3(read); } catch { /* a file with odd tags still plays, under its file name */ } return t;
  } finally { fs.closeSync(fd); }
}
function small(pic) { try { let i = nativeImage.createFromBuffer(Buffer.from(pic)); if (i.isEmpty()) return ''; const { width: w, height: h } = i.getSize(), s = Math.min(w, h); i = i.crop({ x: (w - s) >> 1, y: (h - s) >> 1, width: s, height: s }).resize({ width: Math.min(s, 220), quality: 'best' }); return 'data:image/jpeg;base64,' + i.toJPEG(80).toString('base64'); } catch { return ''; } }

/* ---------- adding, playing and taking off the list ---------- */
function one(f) {
  const t = tags(f), name = path.basename(f, path.extname(f)).replace(/_/g, ' ').replace(/^\d{1,3}[ .-]+(?=\D)/, '').trim(), cut = / [-–] /.exec(name), id = 'f' + crypto.createHash('sha1').update(f).digest('hex').slice(0, 16); all().set(id, f);
  return { id, t: t.t || (cut ? name.slice(cut.index + 3) : name) || 'Song', by: t.by || (cut ? name.slice(0, cut.index) : 'Your file'), byId: 0, al: t.al || '', alId: 0, art: t.pic ? small(t.pic) : '', d: t.d || 0, pre: '', ex: false, own: true };
}
function gather(paths) { // files, and what is inside folders
  const out = [], look = (p, deep) => { if (out.length >= 1000) return; let s; try { p = fs.realpathSync(p); s = fs.statSync(p); } catch { return; } if (s.isFile()) { if (kind(p) && !path.basename(p).startsWith('.')) out.push(p); } else if (s.isDirectory() && deep < 4) for (const n of fs.readdirSync(p).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))) if (!n.startsWith('.')) look(path.join(p, n), deep + 1); };
  for (const p of paths) if (typeof p === 'string' && path.isAbsolute(p)) look(p, 0); return [...new Set(out)];
}
async function add(paths) { const songs = []; for (const f of gather(paths)) { try { songs.push(one(f)); } catch { /* can't be read */ } if (songs.length % 12 === 0) await new Promise(r => setImmediate(r)); } if (songs.length) write(); return { songs }; }
async function choose(win) {
  const r = await dialog.showOpenDialog(win, { title: 'Add your songs', buttonLabel: 'Add', properties: ['openFile', 'multiSelections', ...(process.platform === 'darwin' ? ['openDirectory'] : [])], filters: [{ name: 'Songs', extensions: Object.keys(TYPES) }] }); return r.canceled ? { songs: [] } : add(r.filePaths);
}
const has = id => { const f = all().get(String(id)); return !!f && fs.existsSync(f); };
function forget(id) { if (all().delete(String(id))) write(); return true; } // only from the list, never from the computer
async function serve(id, range) { // hands the player one file, or the part of it that it asks for
  const f = all().get(id); if (!f || !kind(f)) return new Response('', { status: 404 }); let size; try { size = (await fs.promises.stat(f)).size; } catch { return new Response('', { status: 404 }); }
  const m = /^bytes=(\d*)-(\d*)$/.exec(range || ''), a = m ? m[1] ? +m[1] : Math.max(0, size - +m[2]) : 0, z = m && m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1; if (a > z) return new Response('', { status: 416, headers: { 'content-range': `bytes */${size}` } });
  const s = fs.createReadStream(f, { start: a, end: z }); s.on('error', () => {}); return new Response(Readable.toWeb(s), { status: m ? 206 : 200, headers: { 'content-type': kind(f), 'accept-ranges': 'bytes', 'content-length': String(z - a + 1), ...(m ? { 'content-range': `bytes ${a}-${z}/${size}` } : {}) } });
}
module.exports = { add, choose, has, forget, serve, tags };
