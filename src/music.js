'use strict';
// Glide Music. The names, covers and charts come from Apple's public catalogue. Full songs play on YouTube's own page behind the tiny player, ads and all, or in its official little player, which stays on screen, and songs
// from Audius, where artists share them for free, play straight from there. Nothing is downloaded or kept, and no player is taken apart. With No ads on, YouTube is not used at all. Your own files are in music-files.js.
const { app, session, BrowserWindow, webContents } = require('electron');
const fs = require('fs'), path = require('path'), files = require('./music-files'), account = require('./music-account');
const HOSTS = { apple: 'https://itunes.apple.com', charts: 'https://rss.marketingtools.apple.com', audius: 'https://api.audius.co', results: 'https://music.youtube.com/search', player: 'https://www.youtube.com/iframe_api', frames: 'https://www.youtube-nocookie.com', signed: 'https://www.youtube.com', watch: 'https://music.youtube.com/watch?v=' }; // tests put a pretend service here
const PAGE = 'http://glide.localhost/player', MINE = 'http://glide.localhost/mine/', PART = 'persist:glide-music', PRIVATE_PART = 'glide-music-private';
const file = n => path.join(app.getPath('userData'), n), wait = ms => new Promise(r => setTimeout(r, ms));

/* ---------- what you like and the albums you make ---------- */
const read = f => { try { const v = JSON.parse(fs.readFileSync(f, 'utf8')); return v && typeof v === 'object' ? v : null; } catch { return null; } };
let kept = false;
function load() {
  const f = file('music.json'), v = read(f); if (v) return v; const b = read(f + '.bak'); if (fs.existsSync(f)) try { fs.renameSync(f, f + '.broken'); } catch { /* it stays where it is */ } return b;
}
function save(v) { // written next to the old one first, then swapped, so a crash can never leave half a file
  if (!v || typeof v !== 'object' || !Array.isArray(v.likes)) return false; const f = file('music.json'); fs.mkdirSync(path.dirname(f), { recursive: true });
  if (!kept && read(f)) { fs.copyFileSync(f, f + '.bak'); kept = true; } fs.writeFileSync(f + '.tmp', JSON.stringify(v)); fs.renameSync(f + '.tmp', f); return true;
}

/* ---------- the catalogue ---------- */
const cache = new Map(), country = () => (app.getLocaleCountryCode() || 'US').toUpperCase().slice(0, 2).replace(/[^A-Z]/g, '') || 'US';
async function get(url, ms = 9000) {
  const c = cache.get(url); if (c && Date.now() - c.at < 20 * 6e4) return c.v; const r = await fetch(url, { signal: AbortSignal.timeout(ms), headers: { accept: 'application/json' } });
  if (!r.ok) throw new Error(r.status === 403 || r.status === 429 ? 'busy' : 'offline'); const v = await r.json(); cache.set(url, { at: Date.now(), v }); if (cache.size > 120) cache.delete(cache.keys().next().value); return v;
}
const S = (v, n = 200) => typeof v === 'string' ? v.slice(0, n) : '', web = u => /^https?:\/\//.test(u || '') ? S(u, 600) : '', big = u => web(u).replace(/\/\d+x\d+(bb)?\.(jpg|png|webp)$/, '/400x400bb.$2');
const song = x => ({ id: 'a' + x.trackId, t: S(x.trackName), by: S(x.artistName), byId: x.artistId || 0, al: S(x.collectionName), alId: x.collectionId || 0, art: big(x.artworkUrl100), d: Math.round((x.trackTimeMillis || 0) / 1000), pre: web(x.previewUrl), ex: x.trackExplicitness === 'explicit' });
const album = x => ({ id: x.collectionId, t: S(x.collectionName), by: S(x.artistName), byId: x.artistId || 0, art: big(x.artworkUrl100), n: x.trackCount || 0, y: S(x.releaseDate, 4), ex: x.collectionExplicitness === 'explicit' });
const free = x => ({ id: 'u' + x.id, t: S(x.title), by: S(x.user?.name), byId: 0, al: '', alId: 0, art: web(x.artwork?.['480x480'] || x.artwork?.['150x150']), d: Math.round(x.duration || 0), pre: '', ex: false, free: true });
const frees = r => (r.data || []).filter(x => x && x.id && x.is_streamable !== false && !x.is_stream_gated && x.access?.stream !== false && !x.is_delete).map(free);
const only = (l, k = 'id') => { const s = new Set(); return l.filter(x => !s.has(x[k]) && s.add(x[k])); };
const lookup = async (ids, more = '') => (await get(`${HOSTS.apple}/lookup?id=${ids}&country=${country()}${more}`)).results || [];
const num = v => { const n = Number(v); if (!Number.isSafeInteger(n) || n < 1) throw new Error('unknown'); return n; };
async function search(q) {
  q = S(String(q), 120).trim(); if (!q) return { songs: [], albums: [], artists: [], free: [] }; const e = encodeURIComponent(q);
  const [a, u] = await Promise.allSettled([get(`${HOSTS.apple}/search?term=${e}&media=music&entity=song,album,musicArtist&limit=50&country=${country()}`), get(`${HOSTS.audius}/v1/tracks/search?query=${e}&app_name=Glide&limit=12`, 5000)]);
  if (a.status === 'rejected' && u.status === 'rejected') throw a.reason; const r = a.value?.results || [], songs = only(r.filter(x => x.kind === 'song' && x.trackId).map(song)), by = r.filter(x => x.wrapperType === 'artist').map(x => ({ id: x.artistId, t: S(x.artistName), g: S(x.primaryGenreName) }));
  for (const s of songs.slice(0, 12)) if (s.byId && !by.some(x => x.id === s.byId) && by.length < 6) by.push({ id: s.byId, t: s.by, g: '' }); for (const x of by) x.art = songs.find(s => s.byId === x.id)?.art || '';
  return { songs, albums: only(r.filter(x => x.wrapperType === 'collection').map(album)), artists: only(by), free: u.value ? frees(u.value) : [] };
}
async function home() {
  const c = country().toLowerCase(), top = async k => (await get(`${HOSTS.charts}/api/v2/${c}/music/most-played/${k === 'songs' ? 40 : 16}/${k}.json`)).feed?.results || [];
  const [s, a, u] = await Promise.allSettled([top('songs').then(async l => { const r = await lookup(l.map(x => num(x.id)).join(',')), m = new Map(r.map(x => [String(x.trackId), x])); return l.map(x => m.get(x.id)).filter(Boolean).map(song); }), top('albums').then(l => l.map(x => ({ id: num(x.id), t: S(x.name), by: S(x.artistName), byId: +x.artistId || 0, art: big(x.artworkUrl100), n: 0, y: '' }))), get(`${HOSTS.audius}/v1/tracks/trending?app_name=Glide&limit=30&time=week`, 6000).then(frees)]);
  if ([s, a, u].every(x => x.status === 'rejected')) throw s.reason; return { songs: s.value || [], albums: a.value || [], free: (u.value || []).filter(x => x.d < 900 && x.art) };
}
async function openAlbum(id) { const r = await lookup(num(id), '&entity=song&limit=200'), a = r.find(x => x.wrapperType === 'collection'); if (!a) throw new Error('unknown'); return { ...album(a), songs: r.filter(x => x.kind === 'song').map(song) }; }
async function openArtist(id) {
  const [s, a] = await Promise.all([lookup(num(id), '&entity=song&limit=30'), lookup(num(id), '&entity=album&limit=40')]), who = s.find(x => x.wrapperType === 'artist') || a.find(x => x.wrapperType === 'artist'); if (!who) throw new Error('unknown');
  return { id: who.artistId, t: S(who.artistName), g: S(who.primaryGenreName), songs: only(s.filter(x => x.kind === 'song').map(song)), albums: only(a.filter(x => x.wrapperType === 'collection').map(album)).sort((x, y) => y.y.localeCompare(x.y)) };
}

/* ---------- which video is this song? ---------- */
// Looks the song up on YouTube Music's own search page, the way a person would, one song at a time, and remembers the answer. It reads the names, lengths and kinds and nothing else.
// YouTube Music says of each one what it is: ATV is the plain song with its cover, OMV the official music video, UGC somebody's upload. A song is the plain one, unless they ask for the video.
const plain = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/\$/g, 's').replace(/&/g, ' and ').replace(/['’`.]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const core = t => plain(String(t).replace(/\s*[([][^)\]]*(feat|ft|with|from|remaster|version|edit|bonus|deluxe|explicit)[^)\]]*[)\]]/gi, '').replace(/\s+-\s+.*(remaster|version|edit).*$/i, ''));
const ODD = ['live', 'cover', 'karaoke', 'remix', 'slowed', 'sped', 'nightcore', 'reverb', 'instrumental', 'reaction', 'tutorial', '8d', 'hour', 'hours', 'loop', 'mashup', 'parody', 'acoustic', 'teaser', 'trailer', 'lesson', 'piano', 'guitar', 'drum', 'bass boosted', 'behind the scenes', 'dance practice', 'loud', 'clean', 'mix'];
function rate(s, v) { // how sure are we that this video is that song
  const t = plain(v.t), all = ' ' + t + ' ' + plain(v.by) + ' ', T = core(s.t).split(' ').filter(Boolean), A = plain(String(s.by).split(/,|&|\bfeat\b|\bx\b/i)[0]), own = ' ' + plain(s.t) + ' '; if (!T.length) return -9;
  const has = T.filter(w => all.includes(` ${w} `)).length / T.length; if (has < .6) return -9; let n = has * 5 + (A && (all.includes(` ${A} `) || all.replace(/ /g, '').includes(A.replace(/ /g, ''))) ? 4 : -4);
  if (s.d && v.d) { const x = Math.abs(v.d - s.d); n += x <= 3 ? 4 : x <= 10 ? 2.5 : x <= 45 ? 0 : x <= 90 ? -2 : -6; } for (const w of ODD) if (` ${t} `.includes(` ${w} `) && !own.includes(` ${w} `)) n -= w === 'clean' ? 1 : 4;
  const c = plain(v.by).replace(/ (topic|official|vevo)$| ?vevo$/, ''); if (A && c.replace(/ /g, '') === A.replace(/ /g, '')) n += 6; // the artist's own channel before somebody else's copy
  // the plain sound with just the cover before a music video, but the artist's own video before a stranger's copy
  const theirs = A && c.replace(/ /g, '') === A.replace(/ /g, ''); if (v.k === 'ATV') return n + (theirs ? 6 : 2); if (/\btopic$/.test(plain(v.by)) || /\baudio\b/.test(t)) n += theirs ? 5 : 1; else if (/\b(lyrics?|lyric video|visuali[sz]er)\b/.test(t)) n += theirs ? 1.5 : 0; else if (/\b(music video|official video|official (hd|4k) video|mv|m v)\b/.test(t)) n -= 1; return n;
}
let looker = null, rest = 0, line = Promise.resolve(), known = null; const hushed = new Map(); // what incognito looked up: only for as long as Glide is open, never written down
const memory = () => known ||= new Map(Object.entries(read(file('music-videos.json')) || {}).filter(([k, v]) => Array.isArray(v) && /\|[sv]$/.test(k))); // older answers could be music videos
const LOOK = `(()=>{const x=e=>(e?.innerText||e?.textContent||'').trim();for(const s of document.querySelectorAll('ytmusic-shelf-renderer')){const l=[...s.querySelectorAll('ytmusic-responsive-list-item-renderer')];if(l.length)return{of:x(s.querySelector('h2')).slice(0,20),l:l.slice(0,14).map(e=>({u:e.querySelector('a[href*="watch?v="]')?.href||'',t:x(e.querySelector('.title')).slice(0,200),x:x(e.querySelector('.secondary-flex-columns')).replace(/\\s+/g,' ').slice(0,200),k:(/MUSIC_VIDEO_TYPE_(\\w+)/.exec(JSON.stringify(e.data||{}))||[])[1]||''}))}}return null})()`;
const CHIP = n => `(()=>{const c=[...document.querySelectorAll('ytmusic-chip-cloud-chip-renderer')].find(e=>(e.innerText||e.textContent).trim()==='${n}');if(!c)return false;(c.querySelector('a,button')||c).click();return true})()`;
const secs = l => { const m = l.match(/(?:\d+:)?\d?\d:\d\d(?= |$)/g); return m ? m.at(-1).split(':').reduce((n, x) => n * 60 + +x, 0) : 0; };
const rowOf = r => { const p = r.x.split('•').map(x => x.trim()); if (/^(song|video)$/i.test(p[0])) p.shift(); return { id: (/[?&]v=([\w-]{11})(?:&|$)/.exec(r.u) || [])[1], t: r.t, by: p[0] || '', d: secs(r.x), k: r.k }; };
function film(s, v) { // how sure are we that this is the song's music video
  if (v.k === 'ATV') return -9; const n = rate({ ...s, d: 0 }, v), t = plain(v.t), x = s.d && v.d ? Math.abs(v.d - s.d) : 0; if (n < 5) return n; // a video is often longer than the song: it has a beginning and an end of its own
  return n + (v.k === 'OMV' ? 4 : 0) + (/\b(audio|lyrics?|visuali[sz]er)\b/.test(t) ? -7 : /\b(official|music) video\b/.test(t) ? 3 : 0) + (x <= 20 ? 2 : x <= 200 ? 0 : -4);
}
const shut = () => { clearTimeout(rest); const v = looker; looker = null; if (v && !v.isDestroyed()) v.destroy(); };
function eyes() { // the window that looks things up
  if (!looker) {
    const ses = session.fromPartition('glide-music-look'); if (!ses.glideReady) { ses.glideReady = true; ses.webRequest.onBeforeRequest((d, cb) => cb({ cancel: /^(image|media|font)$/.test(d.resourceType) || /\.googlevideo\.com\//.test(d.url) })); ses.setPermissionRequestHandler((_w, _p, cb) => cb(false)); ses.on('will-download', e => e.preventDefault()); } // only the words are needed
    looker = new BrowserWindow({ show: false, width: 1100, height: 900, focusable: false, skipTaskbar: true, webPreferences: { session: ses, sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } }); looker.webContents.setAudioMuted(true); looker.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); // a window that is never shown: YouTube only fills in its list in a page that has a size
  }
  clearTimeout(rest); return looker.webContents;
}
// Lookups wait for each other. A song the person picks right now doesn't wait: whatever is being looked up for something else stops.
const jobs = new Set(), job = key => { const j = { key, stop: false }; jobs.add(j); return j; };
async function ask(s, me) {
  if (me.stop) return { error: 'stopped' };
  const wc = eyes(), q = `${s.by} ${s.t}`.slice(0, 160), end = Date.now() + 32000; let bad = '', seen = 0, late = false; /* a busy computer or slow internet can need long for this page */ wc.loadURL(`${HOSTS.results}?q=${encodeURIComponent(q)}&hl=en`).catch(e => { if (/ERR_(INTERNET|NAME|NETWORK|CONNECTION|ADDRESS|TIMED)/.test(e.message)) bad = 'offline'; });
  const run = c => Promise.race([wc.executeJavaScript(c).catch(() => null), wait(1500).then(() => null)]), up = () => { const u = wc.isDestroyed() ? '' : wc.getURL(); if (/consent\.(youtube|google)/.test(u)) bad = 'consent'; if (/google\.com\/sorry/.test(u)) bad = 'robot'; return !bad && !me.stop && !wc.isDestroyed() && Date.now() < end; };
  const list = async name => { let hit = 0, was = ''; while (up()) { await wait(110); if (!wc.getURL().startsWith(HOSTS.results)) continue; if (hit && Date.now() - hit > 14000) { late = true; return []; }
    if (!hit) { if (await run(CHIP(name))) hit = Date.now(); else if (!seen) { if (await run(`!!document.querySelector('ytmusic-chip-cloud-chip-renderer')`)) seen = Date.now(); } else if (Date.now() - seen > 4000) return []; /* it answered, and has none of these */ continue; } const r = await run(LOOK); if (r?.of !== name) continue; const k = r.l.map(x => x.u).join(); if (k === was) return r.l.map(rowOf).filter(x => x.id); was = k; } late = true; return []; };
  const best = (l, f) => l.map(x => ({ ...x, n: f(s, x) })).filter(x => x.n >= 5).sort((a, b) => b.n - a.n).slice(0, 5); let l = [], any = false;
  if (s.clip) { const v = await list('Videos'); any = v.length > 0; l = best(v, film); }
  else { const a = await list('Songs'); any = a.length > 0; l = best(a, rate); if (!l.length && up()) { const v = await list('Videos'); any ||= v.length > 0; l = best(v, rate); l = [...l.filter(x => x.k !== 'OMV'), ...l.filter(x => x.k === 'OMV')]; } } // the music video only when there is nothing else at all
  rest = setTimeout(shut, 45e3); return me.stop && !l.length ? { error: 'stopped' } : l.length || any && !late ? { list: l } : { error: bad || (late ? 'slow' : 'none') };
}
// ---------- what goes with this song? ----------
// YouTube Music has a list for every song of what goes with it. Glide reads that list signed out, in the same window it looks songs up in, so it is about the song and never about the person.
// One song's list wanders a bit, so the lists of its first two neighbours are read too: what is on more than one of them comes first. For an album, the lists of a few of its songs do that.
const NEXT = `[...document.querySelectorAll('ytmusic-player-queue ytmusic-player-queue-item')].slice(0,60).map(e=>{const d=e.data||{},x=c=>(e.querySelector(c)?.textContent||'').trim();return{id:d.videoId||'',t:x('.song-title').slice(0,200),by:x('.byline').split('•')[0].trim().slice(0,200),d:x('.duration'),k:(/MUSIC_VIDEO_TYPE_(\\w+)/.exec(JSON.stringify(d))||[])[1]||'',art:d.thumbnail?.thumbnails?.at(-1)?.url||''}})`;
const mates = new Map();
async function around(id, me) { // the list that goes with one song
  if (mates.has(id)) return mates.get(id); if (me.stop) return []; const wc = eyes(), end = Date.now() + 12000; let l = [], was = -1; wc.loadURL(`${HOSTS.watch}${id}&list=RDAMVM${id}&hl=en`).catch(() => {});
  while (Date.now() < end && !me.stop && !wc.isDestroyed()) { await wait(150); const u = wc.getURL(); if (/consent\.(youtube|google)|google\.com\/sorry/.test(u)) break; if (!u.includes(id)) continue; const r = await Promise.race([wc.executeJavaScript(NEXT).catch(() => null), wait(1500).then(() => null)]); if (r?.length > 3 && r[0].id === id && r.length === was) { l = r; break; } was = r?.length; }
  if (!wc.isDestroyed()) wc.loadURL('about:blank').catch(() => {}); rest = setTimeout(shut, 45e3); l = l.filter(x => /^[\w-]{11}$/.test(x.id) && x.t && x.by && x.id !== id); if (l.length) { mates.set(id, l); if (mates.size > 60) mates.delete(mates.keys().next().value); } return l;
}
const same = (a, b) => core(a.t) === core(b.t); // the same song, whoever sings it
function blend(lists, have, n = 14) { // lists: what goes with each song. Shared ones first, nothing they already have, never two of one artist in a row when it can be helped
  const m = new Map(); lists.forEach((l, i) => l.forEach((x, j) => { const k = core(x.t) + '|' + plain(x.by), y = m.get(k) || { ...x, on: 0, at: 0 }; y.on++; y.at += j / Math.max(1, l.length) + i * .02; m.set(k, y); }));
  const l = [...m.values()].filter(x => { const s = secs(x.d); return x.k === 'ATV' && s >= 60 && s <= 720 && core(x.t) && !have.some(h => same(h, x)) && !ODD.some(w => ` ${plain(x.t)} `.includes(` ${w} `)); }).sort((a, b) => b.on - a.on || a.at - b.at), out = [], by = x => plain(x.by.split(/,|&/)[0]), times = new Map();
  while (l.length && out.length < n) { let i = l.findIndex(x => (!out.length || by(out.at(-1)) !== by(x)) && (times.get(by(x)) || 0) < 3); if (i < 0) i = 0; const [x] = l.splice(i, 1); if (out.some(y => same(y, x))) continue; times.set(by(x), (times.get(by(x)) || 0) + 1); out.push(x); } return out;
}
const tune = x => ({ id: 'y' + x.id, t: S(x.t), by: S(x.by), byId: 0, al: '', alId: 0, art: web(x.art).replace(/=w\d+-h\d+/, '=w400-h400'), d: secs(x.d), pre: '', ex: false });
async function similar(o, quiet) { // -> { songs }
  const pick = l => (Array.isArray(l) ? l : []).filter(s => s && typeof s.t === 'string' && typeof s.by === 'string'), seeds = pick(o?.seeds).slice(0, 3), have = pick(o?.have).slice(-300); if (!seeds.length) return { songs: [] };
  const ids = []; const me = job('similar'); try { for (const s of seeds) { if (me.stop) break; const r = await find({ ...s, now: false, clip: false, own: false, free: false, noads: false }, quiet).catch(() => null); if (r?.videos?.[0]) ids.push(r.videos[0]); } if (me.stop || !ids.length) return { songs: [], stopped: me.stop };
  const go = line.then(async () => { const l = []; for (const id of ids) l.push(await around(id, me)); if (ids.length === 1) for (const x of blend([l[0]], have, 2)) l.push(await around(x.id, me)); return blend(l.filter(x => x.length), [...have, ...seeds]); }); line = go.catch(() => {}); const l = await go; return { songs: me.stop ? [] : l.map(tune), stopped: me.stop }; } finally { jobs.delete(me); }
}
// Without YouTube: only when the artist's own Audius page has the song.
async function gratis(s) {
  const r = frees(await get(`${HOSTS.audius}/v1/tracks/search?query=${encodeURIComponent(S(`${s.t} ${s.by}`, 120))}&app_name=Glide&limit=12`, 6000)), who = plain(String(s.by).split(/,|&|\bfeat\b/i)[0]);
  const x = r.find(x => who && plain(x.by) === who && core(x.t) === core(s.t) && (!s.d || !x.d || Math.abs(x.d - s.d) < 20)); return x ? { audio: stream(x.id) } : { error: 'ads' };
}
const stream = id => `${HOSTS.audius}/v1/tracks/${encodeURIComponent(String(id).slice(1))}/stream?app_name=Glide`;
async function find(s, quiet) { // -> { videos: [ids] } or { audio: url }
  if (s.own) return quiet || !files.has(s.id) ? { error: 'gone' } : { audio: MINE + s.id }; if (s.noads && !s.free) return gratis(s); if (s.free) return { audio: stream(s.id) }; if (!s.clip && /^y[\w-]{11}$/.test(s.id)) return { videos: [s.id.slice(1)], watch: HOSTS.watch }; // from a list of what goes with a song: it is already known which one it is
  const key = plain(s.by) + '|' + plain(s.t) + '|' + Math.round((s.d || 0) / 5) + (s.clip ? '|v' : '|s'), m = quiet ? hushed : memory(); if (m.has(key)) return { videos: m.get(key), watch: HOSTS.watch };
  if (s.now) for (const j of jobs) if (j.key !== key) j.stop = true; const me = job(key), mine = line.then(() => m.has(key) ? { list: m.get(key).map(id => ({ id })) } : ask(s, me)); line = mine.catch(() => {}); let r; try { r = await mine; } finally { jobs.delete(me); } if (r.error) return r; const v = r.list.map(x => x.id); if (!v.length) return { error: 'none' };
  m.set(key, v); if (m.size > 2000) m.delete(m.keys().next().value); if (!quiet) try { fs.writeFileSync(file('music-videos.json.tmp'), JSON.stringify(Object.fromEntries(m))); fs.renameSync(file('music-videos.json.tmp'), file('music-videos.json')); } catch { /* it will be looked up again */ } return { videos: v, watch: HOSTS.watch };
}

/* ---------- the player ---------- */
// One small page of ours with YouTube's official player in it, and a sound element for songs from Audius and short previews. It has its own cookies, so it doesn't know who you are on YouTube.
const HTML = frames => `<!doctype html><meta charset="utf-8"><meta name="referrer" content="strict-origin-when-cross-origin"><title>Glide Music</title><style>html,body{margin:0;height:100%;background:#000;overflow:hidden}#v,#v iframe{position:absolute;inset:0;width:100%;height:100%;border:0}</style><div id="v"></div><audio id="a"></audio><script>
let Y=null,ready=null,now=null,vol=80;const A=document.getElementById('a'),say=m=>glidePlayer.say({...m,tag:now&&now.tag}),V=document.getElementById('v');
const yt=()=>ready||=new Promise((ok,no)=>{const s=document.createElement('script');s.src=${JSON.stringify(HOSTS.player)};s.onerror=()=>{ready=null;no()};window.onYouTubeIframeAPIReady=()=>{V.innerHTML='<div id="p"></div>';Y=new YT.Player('p',{width:'100%',height:'100%',host:${JSON.stringify(frames)},playerVars:{playsinline:1,rel:0,fs:0,origin:location.origin},events:{onReady:()=>ok(),onStateChange:e=>{if(!now||now.k!=='yt')return;const s={0:'ended',1:'playing',2:'paused',3:'loading'}[e.data];if(s)say({k:'state',s,t:Y.getCurrentTime(),d:Y.getDuration()})},onError:e=>{if(now&&now.k==='yt')say({k:'error',code:e.data})}}})};document.head.append(s)});
const hush=()=>{A.pause();A.removeAttribute('src');A.load()};
window.player={
 async yt(id,t,tag){now={k:'yt',tag};hush();try{await yt()}catch{return say({k:'error',code:'offline'})}if(now.tag!==tag)return;Y.setVolume(vol);Y.loadVideoById({videoId:id,startSeconds:t||0})},
 audio(u,t,tag){now={k:'audio',tag};if(Y)Y.stopVideo();A.src=u;A.volume=vol/100;A.currentTime=t||0;A.play().catch(e=>{if(e.name!=='AbortError'&&now&&now.tag===tag)say({k:'error',code:e.name})})},
 play(){if(now)now.k==='yt'?Y&&Y.playVideo():A.play().catch(()=>{})},pause(){if(now)now.k==='yt'?Y&&Y.pauseVideo():A.pause()},stop(){now=null;hush();if(Y)Y.stopVideo()},
 seek(t){if(now)now.k==='yt'?Y&&Y.seekTo(t,true):A.currentTime=t},vol(v){vol=v;A.volume=v/100;if(Y&&Y.setVolume)Y.setVolume(v)},
 about(m){try{navigator.mediaSession.metadata=new MediaMetadata({title:m.t,artist:m.by,album:m.al,artwork:m.art?[{src:m.art}]:[]})}catch{}}};
for(const [e,s] of [['playing','playing'],['pause','paused'],['waiting','loading'],['ended','ended']])A.addEventListener(e,()=>{if(now&&now.k==='audio'&&!(e==='pause'&&A.ended))say({k:'state',s,t:A.currentTime,d:A.duration||0})});A.addEventListener('error',()=>{if(now&&now.k==='audio'&&A.src)say({k:'error',code:'audio'})});
for(const k of ['previoustrack','nexttrack'])try{navigator.mediaSession.setActionHandler(k,()=>say({k:'key',to:k==='nexttrack'?1:-1}))}catch{}
setInterval(()=>{if(!now)return;if(now.k==='yt'){if(Y&&Y.getCurrentTime&&Y.getPlayerState()===1)say({k:'time',t:Y.getCurrentTime(),d:Y.getDuration()})}else if(!A.paused)say({k:'time',t:A.currentTime,d:A.duration||0})},500);
say({k:'ready'});
</script>`;
function sessionFor(isPrivate) {
  const ses = session.fromPartition(isPrivate ? PRIVATE_PART : PART); if (ses.glideReady) return ses; ses.glideReady = true;
  ses.protocol.handle('http', async r => { const u = new URL(r.url); if (!isPrivate && r.url.startsWith(MINE)) return files.serve(u.pathname.slice(6), r.headers.get('range')); return u.host === 'glide.localhost' && u.pathname === '/player' ? new Response(HTML(!isPrivate && await account.linked() ? HOSTS.signed : HOSTS.frames), { headers: { 'content-type': 'text/html; charset=utf-8' } }) : u.hostname === '127.0.0.1' && HOSTS.apple.startsWith('http://127.0.0.1') ? fetch(r.url, { headers: r.headers.get('range') ? { range: r.headers.get('range') } : {} }) : new Response('', { status: 404 }); });
  ses.setPermissionRequestHandler((_w, p, cb) => cb(/^(fullscreen|mediaKeySystem|storage-access)$/.test(p))); ses.setPermissionCheckHandler((_w, p) => /^(fullscreen|mediaKeySystem|storage-access)$/.test(p)); ses.on('will-download', e => e.preventDefault());
  if (account.own.ua) ses.webRequest.onBeforeSendHeaders({ urls: ['https://accounts.google.com/*', 'https://accounts.youtube.com/*'] }, (d, cb) => cb({ requestHeaders: { ...d.requestHeaders, 'User-Agent': account.own.ua } })); return ses;
}
const partition = isPrivate => isPrivate ? PRIVATE_PART : PART;
// The window asks for the player's page. It gets no Node, a bridge that can only report, and can't be sent anywhere else.
function attach(prefs, params, isPrivate) { sessionFor(isPrivate); for (const k of Object.keys(prefs)) if (/^node/i.test(k)) delete prefs[k]; Object.assign(prefs, { preload: path.join(__dirname, 'music-preload.js'), nodeIntegration: false, nodeIntegrationInSubFrames: false, contextIsolation: true, sandbox: true, webSecurity: true, webviewTag: false, backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' }); return params.src === PAGE; }
// Songs play on YouTube Music's own page, like in any browser. That page is in Music's session, not in the one the other tabs use. Glide looks at how far the song is, and stops it at its end, before
// YouTube Music goes on with a song of its own choosing. Ads play as they come. When YouTube offers its Skip button, Glide shows one too, and passes on the person's own press. It never presses by itself:
// YouTube only wants people to press it.
const isWatch = u => typeof u === 'string' && u.startsWith(HOSTS.watch), WORLD = 7331;
const HOW = `(()=>{const p=document.querySelector('#movie_player'),v=p&&p.querySelector('video'),x=new URL(location.href).searchParams.get('v'),ad=()=>p.classList.contains('ad-showing');if(v&&!v.glide){v.glide=1;v.addEventListener('timeupdate',()=>{if(!ad()&&v.duration>3&&v.duration-v.currentTime<.32&&!v.paused){v.glide=2;v.pause()}});v.addEventListener('seeking',()=>{v.glide=1});v.addEventListener('emptied',()=>{v.glide=1})}let s=null;if(p&&ad()){const b=[...p.querySelectorAll('.ytp-skip-ad-button,.ytp-ad-skip-button-modern,.ytp-ad-skip-button')].find(e=>e.offsetWidth&&getComputedStyle(e).visibility!=='hidden');if(b){const r=b.getBoundingClientRect();s=[r.left+r.width/2,r.top+r.height/2]}}return{v:x||'',ad:!!p&&ad(),s,c:v?v.currentTime:0,d:v&&isFinite(v.duration)?v.duration:0,p:!v||v.paused,m:!!v&&v.muted,e:!!v&&(v.ended||v.glide===2&&v.paused),no:!!document.querySelector('ytd-watch-flexy[player-unavailable]')||(p?.querySelector('.ytp-error')?.offsetHeight||0)>40,ask:/(^|\\.)consent\\./.test(location.hostname)}})()`;
const spots = new Map(), ads = new Set(); // where YouTube's Skip button is right now, and the song pages that have an ad on
function follow(wc, say) {
  const id = wc.id; wc.once('destroyed', () => { spots.delete(id); ads.delete(id); }); const look = async () => { if (wc.isDestroyed()) return void spots.delete(id); const r = await Promise.race([wc.executeJavaScriptInIsolatedWorld(WORLD, [{ code: HOW }]).catch(() => null), wait(1500).then(() => null)]); if (wc.isDestroyed()) return void spots.delete(id);
    if (r) { const { s, ...m } = r; s ? spots.set(id, { x: s[0], y: s[1], at: Date.now() }) : spots.delete(id); m.ad ? ads.add(id) : ads.delete(id); try { say({ type: 'song', id, ...m, skip: !!s }); } catch { /* the window is just closing */ } } setTimeout(look, r?.ad || !r?.d ? 150 : 400); }; setTimeout(look, 150);
}
const drawn = wc => Promise.race([wc.executeJavaScriptInIsolatedWorld(WORLD, [{ code: 'new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))' }]).catch(() => false), wait(3000).then(() => false)]); // a page only draws, and only takes a press, once it is really showing
async function skip(id) { // they pressed Skip in Glide: the same press on YouTube's button, once
  const wc = spots.has(id) && webContents.fromId(id); if (!wc || wc.isDestroyed() || !isPlayer(wc) || !await drawn(wc) || wc.isDestroyed()) return false; const at = spots.get(id); if (!at || Date.now() - at.at > 2500) return false; const z = wc.getZoomFactor(), x = Math.round(at.x * z), y = Math.round(at.y * z);
  wc.sendInputEvent({ type: 'mouseMove', x, y }); for (const type of ['mouseDown', 'mouseUp']) wc.sendInputEvent({ type, x, y, button: 'left', clickCount: 1 }); await drawn(wc); return true;
}
const isPlayer = wc => [PART, PRIVATE_PART].some(p => wc.session === session.fromPartition(p));
function wire(wc, open) { wc.on('will-navigate', e => { if (e.url !== PAGE) { e.preventDefault(); } }); wc.setWindowOpenHandler(({ url }) => { if (/^https:\/\/(www\.)?youtube\.com\//.test(url)) open(url); return { action: 'deny' }; }); }

const OPS = { load: (_a, p) => p ? null : load(), save: (v, p) => p ? false : save(v), search, home, album: openAlbum, artist: openArtist, find: (s, p) => find(s, p), similar: (o, p) => similar(o, p), skip: id => skip(id), account: async (a, p, win, link) => { if (p) return { on: false, premium: null }; sessionFor(false); return a === 'in' ? account.signIn(win, link) : a === 'out' ? account.signOut() : { on: await account.linked(), premium: null }; }, choose: (_a, p, win) => p ? { songs: [] } : files.choose(win), add: (l, p) => p || !Array.isArray(l) ? { songs: [] } : files.add(l), forget: (id, p) => p ? false : files.forget(id) };
async function call(op, a, isPrivate, win, link) { if (!Object.hasOwn(OPS, op)) return { error: 'unknown' }; try { return await OPS[op](a, isPrivate, win, link); } catch (e) { return { error: /^(busy|unknown|offline)$/.test(e.message) ? e.message : 'offline' }; } }
module.exports = { blend, similar, account, HOSTS, PAGE, partition, sessionFor, attach, isWatch, follow, ads, isPlayer, wire, call, rate, shut, cache };
