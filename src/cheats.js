'use strict';
/* The cheat menu for browser games you play alone. This side puts the cheats into the page (cheats-page.js), finds numbers in the game's memory, and watches for other players:
   as soon as a page opens a live connection, or is a game known to be played online, everything is switched off and stays locked until another page opens there. */
const { webFrameMain, webContents } = require('electron');
const PAGE = require('./cheats-page') + require('./cheats-deep'), frames = require('./assist-frames');
const K = c => `window[Symbol.for('glide.cheats')]?.${c}`, within = (p, ms) => Promise.race([Promise.resolve(p).catch(() => null), new Promise(r => setTimeout(() => r(null), ms))]);
const num = (v, a, b, d = 0) => Number.isFinite(+v) && v !== null ? Math.min(b, Math.max(a, +v)) : d, hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const ONLINE = /(^|\.)(krunker\.io|agar\.io|slither\.io|diep\.io|shellshock\.io|1v1\.lol|skribbl\.io|gartic\.io|garticphone\.com|chess\.com|lichess\.org|roblox\.com|surviv\.io|moomoo\.io|zombs\.io|zombsroyale\.io|bonk\.io|venge\.io|ev\.io|deadshot\.io|smashkarts\.io|paper-io\.com|hole-io\.com|wormate\.io|mope\.io|arras\.io|florr\.io|starve\.io|taming\.io|sploop\.io|evowars\.io|narrow\.one|warbrokers\.io|kirka\.io|voxiom\.io|bloxd\.io|gats\.io|betrayal\.io|powerline\.io|splix\.io|territorial\.io|openfront\.io|generals\.io|jackbox\.tv|kahoot\.(it|com)|blooket\.com|gimkit\.com|quizizz\.com|wayground\.com|pokemonshowdown\.com|playstrategy\.org|boardgamearena\.com|uno-online\.\w+|geoguessr\.com|haxball\.com|curvefever\.pro|tetr\.io|jstris\.jezevec10\.com|typeracer\.com|nitrotype\.com|runescape\.com|pokerstars\.\w+|stake\.\w+)$/;
const CHATTER = /(^|\.)(sentry\.io|hotjar\.(com|io)|clarity\.ms|intercom\.io|crisp\.chat|tawk\.to|zdassets\.com|zendesk\.com|pusher\.com|onesignal\.com|segment\.io|mixpanel\.com|amplitude\.com|livechatinc\.com|drift\.com)$/; // live connections that websites use for help chats and counting visitors, not for games

const lives = new Map(), armed = new Map(), keys = new Set(); let tell = () => {}; // wcId -> who it talks to, wcId -> { host, st }, pages that want the shortcut
const list = wc => { try { return wc.mainFrame.framesInSubtree.slice(0, 24); } catch { return []; } }, each = (wc, code, ms = 1500, hand = false) => Promise.all(list(wc).map(f => within(f.executeJavaScript(code, hand), ms)));
const KINDS = ['key', 'door', 'foe', 'hide', 'item']; // what the cheats can point out in a game
const tidy = s => ({ speed: s?.speed === 0 ? 0 : num(s?.speed, .1, 10, 1), bright: s?.bright ? num(s.bright, 1, 8) : 0, xray: !!s?.xray, wire: !!s?.wire, click: s?.click ? num(s.click, 1, 30) : 0, fx: !!s?.fx, walk: num(s?.walk, .25, 6, 1), jump: num(s?.jump, .5, 6, 1), fly: !!s?.fly, clip: !!s?.clip, inf: !!s?.inf, rate: num(s?.rate, .5, 12, 2), marks: KINDS.filter(k => Array.isArray(s?.marks) && s.marks.includes(k)), hide: !!s?.hide, loot: !!s?.loot, aim: !!s?.aim, silent: !!s?.silent, trig: !!s?.trig, god: !!s?.god, still: !!s?.still, ammo: !!s?.ammo, quick: !!s?.quick, tune: Object.fromEntries(Object.entries(s?.tune && typeof s.tune === 'object' ? s.tune : {}).filter(([k, v]) => k.length < 62 && (typeof v === 'boolean' || Number.isFinite(v))).slice(0, 40)) }), CALM = tidy({});
const locked = wc => { const h = hostOf(wc.getURL()); return ONLINE.test(h) ? h : lives.get(wc.id) || ''; };

// What was found inside the game, from the frame where the most was found. Only short words and numbers get out.
const seen = l => { let b = null, at = 0; l.forEach((x, f) => { const s = x?.seen; if (!s) return; const n = (s.engine ? 4 : 0) + (s.me ? 2 : 0) + (Array.isArray(s.goods) ? Math.min(3, s.goods.length) : 0) + (s.dug ? .5 : 0) + (Array.isArray(s.things) ? Math.min(3, s.things.length) : 0); if (!b || n > at) { at = n; b = { f, dug: num(s.dug, 0, 99), engine: ['three', 'babylon', 'playcanvas'].includes(s.engine) ? s.engine : '', real: !!s.real, me: ['yes', 'camera', 'learn', 'none'].includes(s.me) ? s.me : '', fx: !!s.fx, goods: (Array.isArray(s.goods) ? s.goods : []).slice(0, 10).map(g => ({ n: String(g?.n ?? '').slice(0, 24), v: Number.isFinite(g?.v) ? g.v : null, on: !!g?.on })), quick: !!s.quick, kind: ['shoot', 'drive', 'scare', 'jump', 'idle'].includes(s.game?.kind) ? s.game.kind : '', foes: !!s.game?.foes, can: !!s.game?.can, silent: !!s.game?.silent, shots: num(s.game?.shots, 0, 1e6), car: !!s.game?.car, says: ['shoot', 'drive', 'scare'].filter(k => s.game?.says?.[k] >= 4), tuned: (Array.isArray(s.tuned) ? s.tuned : []).slice(0, 40).map(p => ({ id: String(p?.id ?? '').slice(0, 61), who: String(p?.who ?? '').slice(0, 24), n: String(p?.n ?? '').slice(0, 28), w: ['flip', 'none', 'less', 'more', 'have', 'weak'].includes(p?.w) ? p.w : 'more', v: typeof p?.v === 'boolean' || Number.isFinite(p?.v) ? p.v : null, many: num(p?.many, 1, 999), all: !!p?.all, foe: !!p?.foe, on: typeof p?.on === 'boolean' || Number.isFinite(p?.on) ? p.on : null, off: !!p?.off })).filter(p => p.id && p.v !== null), flat: !!s.flat, got: num(s.got, 0, 9999), hid: !!s.hid, things: (Array.isArray(s.things) ? s.things : []).filter(x => KINDS.includes(x?.k)).slice(0, 5).map(x => ({ k: x.k, n: num(x.n, 0, 999), all: num(x.all, 0, 999), l: (Array.isArray(x.l) ? x.l : []).slice(0, 6).map(o => ({ i: num(o?.i, 0, 1e9), n: String(o?.n ?? '').slice(0, 28), d: Number.isFinite(o?.d) ? Math.round(o.d) : null, to: String(o?.to ?? '').slice(0, 28) })) })) }; } }); return b; };
const DEEP = s => s.bright || s.fx || s.inf || s.fly || s.clip || s.walk !== 1 || s.jump !== 1 || s.marks.length || s.hide || s.loot || s.aim || s.silent || s.trig || s.god || s.still || s.ammo || s.quick || Object.keys(s.tune).length > 0, digging = new Set();
async function dig(wc) { // looks through the game's memory for its scene, its player and its supplies
  if (locked(wc) || digging.has(wc.id)) return false; digging.add(wc.id); try { await heap(wc, 'dig', async ({ ev, having, names }) => [await having(await ev('Object.prototype')), await names()], 'K.dig(a,b)', 9000, true); return true; } finally { digging.delete(wc.id); }
}
async function variables(go, ev, c, s, again) { // the named variables of the game's own functions. Only which name stands for which thing; the things themselves stay in the page
  const l = await ev(`${K(`askers(${again})`)}`); if (!l.objectId) return; const fs = (await go('Runtime.getProperties', { objectId: l.objectId, ownProperties: true }, s)).result.filter(p => /^\d+$/.test(p.name) && p.value?.objectId).slice(0, 40), found = new Map(), done = new Set();
  await Promise.all(fs.map(async f => { try { const sc = (await go('Runtime.getProperties', { objectId: f.value.objectId, ownProperties: true }, s)).internalProperties?.find(p => p.name === '[[Scopes]]'); if (!sc?.value?.objectId) return; for (const x of (await go('Runtime.getProperties', { objectId: sc.value.objectId, ownProperties: true }, s)).result) { if (!x.value?.objectId || /^(Global|With)/.test(x.value.description || '') || done.size > 160) continue; done.add(x.value.objectId); for (const v of (await go('Runtime.getProperties', { objectId: x.value.objectId, ownProperties: true }, s)).result) if (v.value?.type === 'object' && v.value.objectId && v.name.length < 33) found.set(v.name, v.value.objectId); } } catch { /* it went away */ } }));
  const names = [...found.keys()].slice(0, 400); if (names.length) await go('Runtime.callFunctionOn', { executionContextId: c, functionDeclaration: `function(n,...v){window[Symbol.for('glide.cheats')].tell?.(n,...v)}`, arguments: [{ value: names }, ...names.map(n => ({ objectId: found.get(n) }))], returnByValue: true }, s);
}
/* Plain numbers like "let ammo = 30" inside a game's own code can't be reached from outside, not even with the names above. But a function that can see them can hand out a way to read and to change them: it is called, stopped before it does anything, asked, and cancelled */
async function borrow(C, go, ev, c, s) {
  const l = await ev(`${K('lenders?.()')}||[]`); if (!l.objectId) return; const props = async id => (await go('Runtime.getProperties', { objectId: id, ownProperties: true }, s)), fs = (await props(l.objectId)).result.filter(p => /^\d+$/.test(p.name) && p.value?.objectId).slice(0, 60); if (!fs.length) return;
  const info = (await Promise.all(fs.map(async f => { try { const ip = (await props(f.value.objectId)).internalProperties || [], sc = ip.find(p => p.name === '[[Scopes]]')?.value?.objectId, at = ip.find(p => p.name === '[[FunctionLocation]]')?.value?.value; if (!sc || !at) return null; const vals = {}; for (const x of (await props(sc)).result) { if (!x.value?.objectId || /^(Global|With)/.test(x.value.description || '')) continue; for (const v of (await props(x.value.objectId)).result) if ((v.value?.type === 'number' || v.value?.type === 'boolean') && v.name.length < 33 && !(v.name in vals)) vals[v.name] = v.value.value ?? 0; } return { id: f.value.objectId, at, vals }; } catch { return null; } }))).filter(Boolean);
  const all = Object.assign({}, ...info.map(f => f.vals)), like = new Set((await go('Runtime.evaluate', { expression: K(`likes(${JSON.stringify(Object.entries(all).slice(0, 800))})`), contextId: c, returnByValue: true }, s)).result.value || []); if (!like.size) return;
  const times = new Map(), jobs = []; for (const f of info) { const names = Object.keys(f.vals).filter(n => like.has(n) && /^[A-Za-z_$][\w$]*$/.test(n) && (times.get(n) || 0) < 3).slice(0, 40); if (!names.length) continue; for (const n of names) times.set(n, (times.get(n) || 0) + 1); jobs.push({ ...f, names }); } if (!jobs.length) return;
  let stop = null; const paused = (_e, m, q, sid) => { if (m !== 'Debugger.paused' || (sid || '') !== s) return; const ours2 = stop && q.hitBreakpoints?.includes(stop); go('Debugger.resume', ours2 ? { terminateOnResume: true } : {}, s).catch(() => {}); }; C.dbg.on('message', paused);
  try {
    await go('Debugger.enable', { maxScriptsCacheSize: 0 }, s); await ev(K('lending(true)'));
    const trial = (await go('Runtime.evaluate', { expression: '(()=>{const f=()=>{window[Symbol.for("glide.lend")]=0};return f})()', contextId: c, objectGroup: 'cheats' }, s)).result.objectId; jobs.unshift({ id: trial, names: [], vals: {} }); // first one of our own: if that isn't stopped in time, the game's are left alone
    for (const j of jobs) { const { breakpointId } = await go('Debugger.setBreakpointOnFunctionCall', { objectId: j.id, condition: `!!globalThis[Symbol.for('glide.lend')]?.({${j.names.map(n => `${n}:[()=>${n},_=>{${n}=_}]`).join(',')}})` }, s).catch(() => ({})); if (!breakpointId) continue; stop = breakpointId;
      const r = await go('Runtime.callFunctionOn', { executionContextId: c, functionDeclaration: `function(f,v){return window[Symbol.for('glide.cheats')].borrow(f,v)}`, arguments: [{ objectId: j.id }, { value: j.vals }], returnByValue: true }, s).catch(e => ({ e })); stop = null; if (!r.e) break; await go('Debugger.removeBreakpoint', { breakpointId }, s).catch(() => {}); }
  } finally { stop = null; await ev(K('lending(false)')).catch(() => {}); await go('Debugger.disable', {}, s).catch(() => {}); C.dbg.off('message', paused); }
  await ev(K('loaned?.()'));
}
async function relearn(wc) { if (locked(wc) || digging.has(wc.id)) return; digging.add(wc.id); try { await heap(wc, 'dig', async () => [], '0', 3000, 'again'); } finally { digging.delete(wc.id); } }
setInterval(async () => { for (const [id, a] of armed) { if (!DEEP(a.st)) continue; const wc = webContents.fromId(id); if (!wc || wc.isDestroyed() || digging.has(id) || lives.has(id)) continue; if ((await each(wc, K('need?.()'), 800)).some(x => x === true)) await dig(wc).catch(() => {}); else if ((await each(wc, K('stale?.()'), 800)).some(x => x === true)) await relearn(wc).catch(() => {}); } }, 1200).unref(); // a game that was still loading, or a new level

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
async function look(wc) { const l = await each(wc, K('look()')); if (l.some(x => x?.peer) && !lives.has(wc.id)) online(wc.id, 'https://another.player'); const why = locked(wc); if (why && armed.has(wc.id)) await off(wc); return { locked: why, pic: l.some(x => x?.pic), held: l.some(x => x?.held), clicks: l.reduce((n, x) => n + num(x?.clicks, 0, 1e9), 0), locks: l.reduce((n, x) => n + num(x?.locks, 0, 99), 0), seen: seen(l), box: await box(wc) }; }
async function open(wc, st) {
  const why = locked(wc); if (why) return { locked: why, held: false, box: await box(wc) }; await each(wc, `${PAGE}0`, 3000); st = tidy(st); armed.set(wc.id, { host: hostOf(wc.getURL()), st }); await each(wc, `${K('free()')};${K(`set(${JSON.stringify(st)})`)}`);
  const [d, r] = await Promise.all([st.speed ? each(wc, K('deep()'), 1500) : [], look(wc)]); return { ...r, deep: d.some(x => x === true) };
}
async function set(wc, st) { if (locked(wc)) return false; st = tidy(st); const a = armed.get(wc.id); if (!a) { await open(wc, st); await close(wc); return true; } a.st = st; await each(wc, K(`set(${JSON.stringify(st)})`)); return true; }
const close = wc => each(wc, K('give()'), 1500, true); // with the hand that closed it: a page only gets the mouse because somebody did something
async function restart(wc, st) { if (locked(wc)) return false; armed.set(wc.id, { host: hostOf(wc.getURL()), st: tidy(st) }); wc.reload(); return true; }

/* ---- everything a game keeps in its memory, handed to a function of the cheats inside the page. It never leaves the page ---- */
async function heap(wc, name, what, call, ms, insides) {
  const had = wc.debugger.isAttached(), C = await frames.connect(wc); if (!C) return false; const go = (m, q, s) => Promise.race([C.dbg.sendCommand(m, q, s || undefined), new Promise((_, no) => setTimeout(() => no(new Error('slow')), ms))]);
  try {
    for (const s of ['', ...C.kids.keys()]) {
      const ctx = [], hear = (_e, m, q, sid) => { if (m === 'Runtime.executionContextCreated' && (sid || '') === s && q.context.auxData?.isDefault) ctx.push(q.context.id); }; C.dbg.on('message', hear); try { await go('Runtime.enable', {}, s); } finally { C.dbg.off('message', hear); }
      for (const c of ctx) try {
        const ev = async e => (await go('Runtime.evaluate', { expression: e, contextId: c, objectGroup: 'cheats' }, s)).result, having = async p => p.objectId ? (await go('Runtime.queryObjects', { prototypeObjectId: p.objectId, objectGroup: 'cheats' }, s)).objects.objectId : null;
        const names = async () => { const l = (await go('Runtime.globalLexicalScopeNames', { executionContextId: c }, s)).names.filter(n => /^[\p{L}$_][\p{L}\p{N}$_]*$/u.test(n) && n !== '__v').slice(0, 600); return (await ev(`({${l.map(n => `${JSON.stringify(n)}:[()=>${n},__v=>{${n}=__v}]`).join(',')}})`)).objectId; };
        if ((await ev(`!!${K(name)}`)).value !== true) continue; const args = (await what({ ev, having, names })).map(o => o ? { objectId: o } : { value: null });
        await go('Runtime.callFunctionOn', { executionContextId: c, functionDeclaration: `function(a,b,c){const K=window[Symbol.for('glide.cheats')];${call};return true}`, arguments: args, returnByValue: true }, s);
        if (insides) { await variables(go, ev, c, s, insides === 'again'); if (insides !== 'again') await borrow(C, go, ev, c, s).catch(() => {}); }
      } catch { /* a frame that went away, or took too long */ }
      await go('Runtime.releaseObjectGroup', { objectGroup: 'cheats' }, s).catch(() => {}); await go('Runtime.disable', {}, s).catch(() => {});
    }
  } catch { /* the page went away */ } finally { if (!had) frames.close(wc.id); } return true;
}

/* ---- numbers ---- */
const clean = r => { let n = 0; const l = []; r.forEach((x, f) => { if (!x) return; n += num(x.n, 0, 1e9); if (Array.isArray(x.l)) x.l.slice(0, 12).forEach((h, i) => l.push({ at: f + ':' + i, n: String(h?.n ?? '').slice(0, 40), v: Number.isFinite(h?.v) ? h.v : null, lock: !!h?.lock })); }); return { n, l: n <= 12 ? l : [] }; };
const hits = async wc => clean(await each(wc, K('hits()'), 3000));
async function find(wc, x, first) {
  if (locked(wc)) return { locked: true }; x = Number(x); if (!Number.isFinite(x)) return { error: 'number' }; if (!armed.has(wc.id)) await set(wc, CALM); if (!first) return clean(await each(wc, K(`next(${x})`), 9000));
  await each(wc, `${PAGE}${K('forget()')}`, 3000);
  const r = await heap(wc, 'scan', async ({ ev, having, names }) => [await having(await ev('Object.prototype')), await names(), await having(await ev(`typeof WebAssembly==='object'?WebAssembly.Memory.prototype:null`))], `K.scan(a,b,c,${x})`, 20000); return r ? hits(wc) : { error: 'tools' };
}
async function put(wc, at, v, lock) { if (locked(wc)) return { locked: true }; const [f, i] = String(at).split(':').map(Number), fr = list(wc)[f]; if (!fr || !Number.isInteger(i) || !Number.isFinite(+v)) return { error: 'number' }; await within(fr.executeJavaScript(K(`put(${i},${+v},${!!lock})`)), 1500); await new Promise(r => setTimeout(r, 180)); return hits(wc); }

/* ---- the shortcut, also while the game has the keyboard ---- */
const MODS = /^(Shift|Alt|Control|Meta)(Left|Right)$/, spell = i => MODS.test(i.code) ? i.code : [i.control && 'Ctrl', i.alt && 'Alt', i.shift && 'Shift', i.meta && 'Meta', i.code].filter(Boolean).join('+');
function shortcut(wc, conf, press) { wc.on('before-input-event', (e, i) => { const c = conf(); if (!c?.on || i.type !== 'keyDown' || !keys.has(wc.id) || spell(i) !== c.key) return; e.preventDefault(); if (!i.isAutoRepeat) press(); }); }
const conf = c => ({ on: c?.on !== false, key: /^((Ctrl|Alt|Shift|Meta)\+){0,4}[A-Za-z0-9]{1,20}$/.test(c?.key || '') ? c.key : 'Alt+KeyC' });

const goods = async (wc, f, i, on) => { if (locked(wc) || !Number.isInteger(i)) return false; await within(list(wc)[f]?.executeJavaScript(K(`keepup?.(${i},${!!on})`)), 1500); return true; };
const warp = async (wc, f, i) => { if (locked(wc) || !Number.isInteger(i)) return false; return within(list(wc)[f]?.executeJavaScript(K(`warp?.(${i})`)), 6000).then(x => x === true); };
const ops = { dig, goods, warp, look, open, set, close, restart, off, find: (wc, x, first) => find(wc, x, !!first), hits, put, forget: wc => each(wc, K('forget()')), key: (wc, on) => { if (on) keys.add(wc.id); else keys.delete(wc.id); return locked(wc); } };
module.exports = { ops, online, meet, shortcut, conf, start: f => { tell = f; }, ONLINE };
