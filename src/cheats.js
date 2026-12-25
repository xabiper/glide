'use strict';
/* The cheat menu for browser games you play alone. This side puts the cheats into the page (cheats-page.js), finds numbers in the game's memory, and watches for other players:
   as soon as a page opens a live connection, or is a game known to be played online, everything is switched off and stays locked until another page opens there. */
const { webFrameMain } = require('electron');
const PAGE = require('./cheats-page'), frames = require('./assist-frames');
const K = c => `window[Symbol.for('glide.cheats')]?.${c}`, within = (p, ms) => Promise.race([Promise.resolve(p).catch(() => null), new Promise(r => setTimeout(() => r(null), ms))]);
const num = (v, a, b, d = 0) => Number.isFinite(+v) && v !== null ? Math.min(b, Math.max(a, +v)) : d, hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const ONLINE = /(^|\.)(krunker\.io|agar\.io|slither\.io|diep\.io|shellshock\.io|1v1\.lol|skribbl\.io|gartic\.io|garticphone\.com|chess\.com|lichess\.org|roblox\.com|surviv\.io|moomoo\.io|zombs\.io|zombsroyale\.io|bonk\.io|venge\.io|ev\.io|deadshot\.io|smashkarts\.io|paper-io\.com|hole-io\.com|wormate\.io|mope\.io|arras\.io|florr\.io|starve\.io|taming\.io|sploop\.io|evowars\.io|narrow\.one|warbrokers\.io|kirka\.io|voxiom\.io|bloxd\.io|gats\.io|betrayal\.io|powerline\.io|splix\.io|territorial\.io|openfront\.io|generals\.io|jackbox\.tv|kahoot\.(it|com)|blooket\.com|gimkit\.com|quizizz\.com|wayground\.com|pokemonshowdown\.com|playstrategy\.org|boardgamearena\.com|uno-online\.\w+|geoguessr\.com|haxball\.com|curvefever\.pro|tetr\.io|jstris\.jezevec10\.com|typeracer\.com|nitrotype\.com|runescape\.com|pokerstars\.\w+|stake\.\w+)$/;
const CHATTER = /(^|\.)(sentry\.io|hotjar\.(com|io)|clarity\.ms|intercom\.io|crisp\.chat|tawk\.to|zdassets\.com|zendesk\.com|pusher\.com|onesignal\.com|segment\.io|mixpanel\.com|amplitude\.com|livechatinc\.com|drift\.com)$/; // live connections that websites use for help chats and counting visitors, not for games

const lives = new Map(), armed = new Map(), keys = new Set(); let tell = () => {}; // wcId -> who it talks to, wcId -> { host, st }, pages that want the shortcut
const list = wc => { try { return wc.mainFrame.framesInSubtree.slice(0, 24); } catch { return []; } }, each = (wc, code, ms = 1500, hand = false) => Promise.all(list(wc).map(f => within(f.executeJavaScript(code, hand), ms)));
const tidy = s => ({ speed: s?.speed === 0 ? 0 : num(s?.speed, .1, 10, 1), bright: s?.bright ? num(s.bright, 1, 4) : 0, xray: !!s?.xray, wire: !!s?.wire, click: s?.click ? num(s.click, 1, 30) : 0 }), CALM = tidy({});
const locked = wc => { const h = hostOf(wc.getURL()); return ONLINE.test(h) ? h : lives.get(wc.id) || ''; };

async function off(wc) { armed.delete(wc.id); if (!wc.isDestroyed()) await each(wc, `${K('letgo()')};${K('forget()')};${K(`set(${JSON.stringify(CALM)})`)}`); }
function online(id, url) { const h = hostOf(url); if (!h || CHATTER.test(h) || lives.get(id) === h) return; lives.set(id, h); tell(id, { type: 'cheats', id, live: h }); } // main.js calls this for every ws: address that wasn't blocked
function meet(wc) {
  const id = wc.id; wc.on('did-start-navigation', d => { if (d.isMainFrame && !d.isSameDocument) lives.delete(id); });
  wc.on('did-frame-navigate', (_e, url, _c, _s, main, pid, rid) => { const a = armed.get(id); if (!a) return; if (main && hostOf(url) !== a.host) return void armed.delete(id); if (lives.has(id)) return; try { webFrameMain.fromId(pid, rid)?.executeJavaScript(`${PAGE}${K(`set(${JSON.stringify(a.st)})`)};0`).catch(() => {}); } catch { /* it went away */ } }); // from its very first moment, for a game that starts again
  wc.once('destroyed', () => { lives.delete(id); armed.delete(id); keys.delete(id); });
}

// Where the game is on the page: the biggest picture, or the biggest frame with one in it.
const BOX = `(()=>{let a=0,b=null;for(const e of document.querySelectorAll('canvas,iframe,embed,object')){const r=e.getBoundingClientRect(),s=r.width*r.height;if(s>a&&r.width>200&&r.height>140){a=s;b=[r.left/innerWidth,r.top/innerHeight,r.right/innerWidth,r.bottom/innerHeight]}}return a>innerWidth*innerHeight*.12?b:null})()`;
const box = async wc => { const b = await within(wc.mainFrame.executeJavaScript(BOX), 800); return Array.isArray(b) ? b.slice(0, 4).map(v => num(v, 0, 1)) : null; };
async function look(wc) { const l = await each(wc, K('look()')); if (l.some(x => x?.peer) && !lives.has(wc.id)) online(wc.id, 'https://another.player'); const why = locked(wc); if (why && armed.has(wc.id)) await off(wc); return { locked: why, pic: l.some(x => x?.pic), held: l.some(x => x?.held), clicks: l.reduce((n, x) => n + num(x?.clicks, 0, 1e9), 0), locks: l.reduce((n, x) => n + num(x?.locks, 0, 99), 0), box: await box(wc) }; }
async function open(wc, st) {
  const why = locked(wc); if (why) return { locked: why, held: false, box: await box(wc) }; await each(wc, `${PAGE}0`, 3000); st = tidy(st); armed.set(wc.id, { host: hostOf(wc.getURL()), st }); await each(wc, `${K('free()')};${K(`set(${JSON.stringify(st)})`)}`);
  const [d, r] = await Promise.all([st.speed ? each(wc, K('deep()'), 1500) : [], look(wc)]); return { ...r, deep: d.some(x => x === true) };
}
async function set(wc, st) { if (locked(wc)) return false; st = tidy(st); const a = armed.get(wc.id); if (!a) { await open(wc, st); await close(wc); return true; } a.st = st; await each(wc, K(`set(${JSON.stringify(st)})`)); return true; }
const close = wc => each(wc, K('give()'), 1500, true); // with the hand that closed it: a page only gets the mouse because somebody did something
async function restart(wc, st) { if (locked(wc)) return false; armed.set(wc.id, { host: hostOf(wc.getURL()), st: tidy(st) }); wc.reload(); return true; }

/* ---- numbers ---- */
const clean = r => { let n = 0; const l = []; r.forEach((x, f) => { if (!x) return; n += num(x.n, 0, 1e9); if (Array.isArray(x.l)) x.l.slice(0, 12).forEach((h, i) => l.push({ at: f + ':' + i, n: String(h?.n ?? '').slice(0, 40), v: Number.isFinite(h?.v) ? h.v : null, lock: !!h?.lock })); }); return { n, l: n <= 12 ? l : [] }; };
const hits = async wc => clean(await each(wc, K('hits()'), 3000));
async function find(wc, x, first) {
  if (locked(wc)) return { locked: true }; x = Number(x); if (!Number.isFinite(x)) return { error: 'number' }; if (!armed.has(wc.id)) await set(wc, CALM); if (!first) return clean(await each(wc, K(`next(${x})`), 9000));
  await each(wc, `${PAGE}${K('forget()')}`, 3000); const had = wc.debugger.isAttached(), C = await frames.connect(wc); if (!C) return { error: 'tools' };
  const go = (m, q, s, ms = 20000) => Promise.race([C.dbg.sendCommand(m, q, s || undefined), new Promise((_, no) => setTimeout(() => no(new Error('slow')), ms))]);
  try {
    for (const s of ['', ...C.kids.keys()]) {
      const ctx = [], hear = (_e, m, q, sid) => { if (m === 'Runtime.executionContextCreated' && (sid || '') === s && q.context.auxData?.isDefault) ctx.push(q.context.id); }; C.dbg.on('message', hear); try { await go('Runtime.enable', {}, s); } finally { C.dbg.off('message', hear); }
      for (const c of ctx) try {
        const ev = async e => (await go('Runtime.evaluate', { expression: e, contextId: c, objectGroup: 'cheats' }, s)).result, having = async p => p.objectId ? (await go('Runtime.queryObjects', { prototypeObjectId: p.objectId, objectGroup: 'cheats' }, s)).objects.objectId : null;
        if ((await ev(`!!${K('scan')}`)).value !== true) continue; const names = (await go('Runtime.globalLexicalScopeNames', { executionContextId: c }, s)).names.filter(n => /^[\p{L}$_][\p{L}\p{N}$_]*$/u.test(n) && n !== '__v').slice(0, 600);
        const lex = await ev(`({${names.map(n => `${JSON.stringify(n)}:[()=>${n},__v=>{${n}=__v}]`).join(',')}})`), objs = await having(await ev('Object.prototype')), mems = await having(await ev(`typeof WebAssembly==='object'?WebAssembly.Memory.prototype:null`)), arg = o => o ? { objectId: o } : { value: null };
        await go('Runtime.callFunctionOn', { executionContextId: c, functionDeclaration: `function(o,l,m,x){${K('scan(o,l,m,x)')};return true}`, arguments: [arg(objs), arg(lex.objectId), arg(mems), { value: x }], returnByValue: true }, s);
      } catch { /* a frame that went away, or took too long */ }
      await go('Runtime.releaseObjectGroup', { objectGroup: 'cheats' }, s).catch(() => {}); await go('Runtime.disable', {}, s).catch(() => {});
    }
  } catch { /* the page went away */ } finally { if (!had) frames.close(wc.id); }
  return hits(wc);
}
async function put(wc, at, v, lock) { if (locked(wc)) return { locked: true }; const [f, i] = String(at).split(':').map(Number), fr = list(wc)[f]; if (!fr || !Number.isInteger(i) || !Number.isFinite(+v)) return { error: 'number' }; await within(fr.executeJavaScript(K(`put(${i},${+v},${!!lock})`)), 1500); await new Promise(r => setTimeout(r, 180)); return hits(wc); }

/* ---- the shortcut, also while the game has the keyboard ---- */
const MODS = /^(Shift|Alt|Control|Meta)(Left|Right)$/, spell = i => MODS.test(i.code) ? i.code : [i.control && 'Ctrl', i.alt && 'Alt', i.shift && 'Shift', i.meta && 'Meta', i.code].filter(Boolean).join('+');
function shortcut(wc, conf, press) { wc.on('before-input-event', (e, i) => { const c = conf(); if (!c?.on || i.type !== 'keyDown' || !keys.has(wc.id) || spell(i) !== c.key) return; e.preventDefault(); if (!i.isAutoRepeat) press(); }); }
const conf = c => ({ on: c?.on !== false, key: /^((Ctrl|Alt|Shift|Meta)\+){0,4}[A-Za-z0-9]{1,20}$/.test(c?.key || '') ? c.key : 'Alt+KeyC' });

const ops = { look, open, set, close, restart, off, find: (wc, x, first) => find(wc, x, !!first), hits, put, forget: wc => each(wc, K('forget()')), key: (wc, on) => { if (on) keys.add(wc.id); else keys.delete(wc.id); return locked(wc); } };
module.exports = { ops, online, meet, shortcut, conf, start: f => { tell = f; }, ONLINE };
