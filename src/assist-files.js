'use strict';
// The assistant's shelf: pictures it made, photos it found and files it wrote or was given. Everything on it has a short id, and the assistant only ever works with ids.
// It can't name a path on this computer, and it can't make up the address of a picture: only ones Glide itself has seen in a search or on a page can be fetched.
const { app, nativeImage, session } = require('electron');
const crypto = require('crypto'), fs = require('fs'), path = require('path'), { pathToFileURL } = require('url');
const DIR = path.join(app.getPath('userData'), 'assistant', 'files'), INDEX = path.join(DIR, 'files.json'), MAX = 25e6, TESTING = !!process.env.GLIDE_TEST && !app.isPackaged;
const HOSTS = { openverse: 'https://api.openverse.org/v1/images/', commons: 'https://commons.wikimedia.org/w/api.php' };
let index = null; const seen = new Map(); let n = 0;

/* ---------- the shelf ---------- */
function all() { if (!index) { try { index = JSON.parse(fs.readFileSync(INDEX, 'utf8')); } catch { index = {}; } } return index; }
function write() { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(INDEX + '.tmp', JSON.stringify(index), { mode: 0o600 }); fs.renameSync(INDEX + '.tmp', INDEX); }
const where = f => path.join(DIR, f.id + path.extname(f.name));
const clean = (s, ext) => { let b = String(s || '').replace(/[\\/:*?"<>|\u0000-\u001f\u202a-\u202e\u2066-\u2069]+/g, ' ').replace(/\s+/g, ' ').replace(/^[. ]+/, '').trim(); if (ext && b.toLowerCase().endsWith('.' + ext)) b = b.slice(0, -ext.length - 1); b = b.slice(0, 80).replace(/[. ]+$/, ''); return (/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(b) ? b + ' file' : b || 'File') + (ext ? '.' + ext : ''); };
const KIND = [['png', 'image/png', b => b.readUInt32BE(0) === 0x89504e47], ['jpg', 'image/jpeg', b => b[0] === 255 && b[1] === 216 && b[2] === 255], ['gif', 'image/gif', b => b.toString('latin1', 0, 4) === 'GIF8'], ['webp', 'image/webp', b => b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP'], ['avif', 'image/avif', b => b.toString('latin1', 4, 12) === 'ftypavif']];
const sniff = b => b.length > 16 ? KIND.find(k => k[2](b)) || null : null; // what it really is, not what it says it is
function put({ name, data, made = false, yours = false, web = null, w = 0, h = 0 }) {
  if (!data.length || data.length > MAX) throw new Error(data.length ? 'That file is over 25 MB.' : 'That file is empty.'); const k = sniff(data), id = 'f' + crypto.randomBytes(4).toString('hex');
  if (k && /^(png|jpg)$/.test(k[0])) { const s = nativeImage.createFromBuffer(data).getSize(); w = s.width; h = s.height; if (!w) throw new Error('That picture is broken.'); }
  const f = { id, name: k ? clean(String(name || '').replace(/\.(png|jpe?g|gif|webp|avif|heic|bmp|tiff?)$/i, ''), k[0]) : clean(name, path.extname(String(name)).slice(1).toLowerCase()), type: k ? k[1] : '', size: data.length, at: Date.now(), ...(k ? { w, h } : {}), ...(made ? { made } : {}), ...(yours ? { yours } : {}), ...(web ? { web } : {}) };
  fs.mkdirSync(DIR, { recursive: true }); all(); fs.writeFileSync(where(f), data, { mode: 0o600 }); index[id] = f; write(); return f;
}
const get = id => { const f = Object.hasOwn(all(), String(id)) ? index[id] : null; return f && fs.existsSync(where(f)) ? f : null; };
const card = f => ({ id: f.id, name: f.name, type: f.type, size: f.size, w: f.w, h: f.h, made: f.made, web: f.web, url: pathToFileURL(where(f)).href }); // for the chat
function drop(ids) { all(); let hit = false; for (const id of [].concat(ids || [])) if (Object.hasOwn(index, String(id))) { fs.rmSync(where(index[id]), { force: true }); delete index[id]; hit = true; } if (hit) write(); }
function tidy() { const l = Object.values(all()).sort((a, b) => b.at - a.at); let sum = 0; drop(l.filter(f => (sum += f.size) > 1e9 || Date.now() - f.at > 120 * 864e5).map(f => f.id)); } // old ones go, so the shelf never grows without end
function save(id, name) { // a copy in Downloads
  const f = get(id); if (!f) return null; const dir = process.env.GLIDE_DOWNLOADS || app.getPath('downloads'), ext = path.extname(f.name), base = (name ? clean(name, ext.slice(1)) : f.name).slice(0, ext ? -ext.length : undefined); fs.mkdirSync(dir, { recursive: true });
  for (let i = 1; ; i++) { const to = path.join(dir, `${base}${i > 1 ? ' ' + i : ''}${ext}`); try { fs.copyFileSync(where(f), to, fs.constants.COPYFILE_EXCL); return to; } catch (e) { if (e.code !== 'EEXIST') throw e; } }
}
const small = (f, side = 1400) => { const i = nativeImage.createFromPath(where(f)); if (i.isEmpty()) return null; const s = i.getSize(), k = Math.min(1, side / Math.max(s.width, s.height)); return k < 1 ? i.resize({ width: Math.round(s.width * k), height: Math.round(s.height * k), quality: 'best' }) : i; };
const onWhite = i => { const b = i.toBitmap(), { width, height } = i.getSize(); if (b.length !== width * height * 4) return i; for (let o = 0; o < b.length; o += 4) { const a = 255 - b[o + 3]; if (a) { b[o] += a; b[o + 1] += a; b[o + 2] += a; b[o + 3] = 255; } } return nativeImage.createFromBitmap(b, { width, height }); }; // see-through parts would turn black in a JPEG

/* ---------- photos from the internet ---------- */
const net = () => { const s = session.fromPartition('glide-pictures'); if (!s.glideReady) { s.glideReady = true; s.setPermissionRequestHandler((_w, _p, cb) => cb(false)); s.webRequest.onBeforeRequest((d, cb) => cb({ cancel: !fine(d.url) })); } return s; }; // no cookies: nobody learns who is asking
const fine = u => { try { const x = new URL(u); return TESTING && x.hostname === '127.0.0.1' || x.protocol === 'https:' && !x.port && /\.[a-z]{2,}$/i.test(x.hostname) && !/\.(local|internal|lan|home|arpa)$/i.test(x.hostname); } catch { return false; } }; // never something on the home network, also not when a site sends us on to it
async function bytes(url, ms = 15000, max = MAX) {
  if (/^data:image\//.test(url)) { const m = url.match(/^data:image\/[\w.+-]+;base64,([\s\S]+)$/); return m ? Buffer.from(m[1], 'base64') : null; } if (!fine(url)) return null;
  const r = await net().fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(ms) }); if (!r.ok || +r.headers.get('content-length') > max) return null;
  const l = []; let sum = 0; for await (const c of r.body) { sum += c.length; if (sum > max) return null; l.push(Buffer.from(c)); } return Buffer.concat(l);
}
const json = async u => { const b = await bytes(u, 9000, 4e6).catch(() => null); try { return JSON.parse(b.toString('utf8')); } catch { return null; } };
const words = (s, m) => String(s || '').replace(/<[^>]*>/g, '').replace(/&(amp|quot|#0?39|lt|gt|nbsp);/g, (_, k) => ({ amp: '&', quot: '"', lt: '<', gt: '>', nbsp: ' ' })[k] || "'").replace(/\s+/g, ' ').trim().slice(0, m);
const know = p => { for (const [id, x] of seen) if (x.url === p.url) return { id, ...x }; const id = 'p' + ++n; seen.set(id, p); if (seen.size > 3000) seen.delete(seen.keys().next().value); return { id, ...p }; };
async function search(q) { // two free libraries, so the photos may really be used, with the name of who took them
  const e = encodeURIComponent(q), [o, c] = await Promise.all([json(`${HOSTS.openverse}?q=${e}&page_size=16&mature=false`), json(`${HOSTS.commons}?action=query&format=json&generator=search&gsrsearch=${encodeURIComponent('filetype:bitmap ')}${e}&gsrnamespace=6&gsrlimit=14&prop=imageinfo&iiprop=url%7Csize%7Cmime%7Cextmetadata&iiurlwidth=1600&iiextmetadatafilter=Artist%7CLicenseShortName%7CImageDescription`)]);
  if (!o && !c) return null; const A = (o?.results || []).filter(x => x.url && !x.mature && !(x.unstable__sensitivity || []).some(s => /mature|image/.test(s))).map(x => ({ url: x.url, thumb: x.thumbnail || x.url, page: x.foreign_landing_url || '', title: words(x.title, 120), by: words(x.creator, 80), licence: x.license ? (/^(cc0|pdm)$/.test(x.license) ? { cc0: 'CC0', pdm: 'Public domain' }[x.license] : `CC ${x.license.toUpperCase()} ${x.license_version || ''}`.trim()) : '', w: x.width || 0, h: x.height || 0 }));
  const B = Object.values(c?.query?.pages || {}).sort((a, b) => a.index - b.index).map(x => [x, x.imageinfo?.[0]]).filter(([, i]) => i && /^image\/(jpeg|png|webp|gif)$/.test(i.mime)).map(([x, i]) => { const m = i.extmetadata || {}; return { url: i.thumburl || i.url, thumb: (i.thumburl || i.url).replace(/\/1600px-/, '/330px-'), page: i.descriptionurl || '', title: words(x.title.replace(/^File:|\.\w+$/g, ''), 120), about: words(m.ImageDescription?.value, 140), by: words(m.Artist?.value, 80), licence: words(m.LicenseShortName?.value, 40), w: i.width, h: i.height }; });
  const out = []; for (let i = 0; i < Math.max(A.length, B.length); i++) { if (A[i]) out.push(A[i]); if (B[i]) out.push(B[i]); } return out.filter(x => fine(x.url)).slice(0, 20).map(know);
}
const thumb = async p => { const b = await bytes(p.thumb || p.url, 6000, 6e6).catch(() => null), i = b && nativeImage.createFromBuffer(b); if (!i || i.isEmpty()) return null; const s = i.getSize(), k = Math.min(1, 300 / Math.max(s.width, s.height)); return i.resize({ width: Math.max(1, Math.round(s.width * k)), height: Math.max(1, Math.round(s.height * k)) }).toJPEG(72).toString('base64'); };
async function fetchOne(id, { held, convert }) { // held(url): the picture as the page itself has it, without asking the site again
  const p = seen.get(String(id)); if (!p) return null; if (p.file && get(p.file)) return get(p.file); let b = p.tab ? await held(p).catch(() => null) : null; if (!b || !sniff(b)) b = await bytes(p.url).catch(() => null); if ((!b || !sniff(b)) && p.thumb && p.thumb !== p.url) b = await bytes(p.thumb).catch(() => null);
  let k = b && sniff(b); if (!k) return null; if (/^(webp|avif)$/.test(k[0])) { const c = await convert(b, k[1]).catch(() => null); if (c) b = c; } // the kinds that Word and many upload pages don't take
  const f = put({ name: p.title || 'Picture', data: b, w: p.w, h: p.h, web: { page: p.page, by: p.by, licence: p.licence } }); p.file = f.id; return f;
}
module.exports = { HOSTS, put, get, where, card, drop, tidy, save, small, onWhite, search, thumb, know, fetchOne, sniff, fine, seen };
