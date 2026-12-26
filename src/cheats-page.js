'use strict';
/* The cheats for browser games, as they run inside the page itself (cheats.js puts them there). Everything is a wrapper around what the browser gives a game: its clock, its timers,
   its 3D drawing and its mouse. Nothing changes until something is switched on, and switching it off puts it back. What a page answers is only ever used as numbers and short names. */
function page() {
  const ID = Symbol.for('glide.cheats'); if (window[ID]) return;
  const own = { raf: window.requestAnimationFrame, caf: window.cancelAnimationFrame, st: window.setTimeout, ct: window.clearTimeout, si: window.setInterval, ci: window.clearInterval, now: Performance.prototype.now, Date: window.Date };
  const real = () => own.now.call(performance), mine = new WeakSet(), K = {}; mine.add(K); mine.add(own); K.texts = [Function.prototype.toString.call(page)]; mine.add(K.texts); K.inner = { own, mine }; mine.add(K.inner); Object.defineProperty(window, ID, { value: K });

  /* ---- the clock: the game's own time, which can run faster, slower or stand still. It never goes back ---- */
  let speed = 1, vb = real(), rb = vb, top = vb, pin = null; // pin: which moment one step of the game thinks it is. It still moves on a little, or a game that waits for the clock would hang
  const V = () => { const v = pin ? pin.b + (real() - pin.r) : vb + (real() - rb) * (speed || .002); return top = v > top ? v : top; };
  Performance.prototype.now = function now() { return this === performance ? V() : own.now.call(this); };
  const today = () => Math.floor(own.Date.now() + V() - real());
  window.Date = new Proxy(own.Date, { construct: (T, a, N) => Reflect.construct(T, a.length ? a : [today()], N === window.Date ? T : N), apply: () => new own.Date(today()).toString(), get: (T, k) => k === 'now' ? today : Reflect.get(T, k) });

  let q = new Map(), cur = null, num = 1e9, armed = false, acc = 0, lastV = vb; const fail = e => own.st.call(window, () => { throw e; });
  const arm = () => { if (!armed) { armed = true; own.raf.call(window, frame); } }, run = at => { cur = q; q = new Map(); for (const [id, f] of cur) { cur.delete(id); try { f.call(window, at); } catch (e) { fail(e); } } };
  function frame(t) { // twice as fast is two steps for each picture, so it works for games that count pictures and for games that look at the clock
    armed = false; let k = 1; if (speed !== 1) { acc += speed; k = Math.floor(acc + 1e-6); acc -= k; } else acc = 0; if (!k) { if (q.size) arm(); return; }
    const to = Math.max(vb, vb + (t - rb) * speed); if (speed === 1) { lastV = to; return run(to); }
    const from = Math.min(to, Math.max(lastV, to - 250)), r0 = real(); for (let i = 0; i < k && q.size; i++) { const at = Math.max(from + (to - from) * (i + 1) / k, i ? lastV : 0); pin = { b: at, r: real() }; lastV = at; try { run(at); } finally { pin = null; } if (i < k - 2 && real() - r0 > 26) i = k - 2; } lastV = to; // too heavy for that many: the last step takes the rest at once
  }
  const raf = function requestAnimationFrame(f) { if (typeof f !== 'function') return own.raf.call(window, f); const id = ++num; q.set(id, f); arm(); return id; }, caf = function cancelAnimationFrame(id) { if (!q.delete(id) && !cur?.delete(id)) own.caf.call(window, id); };
  window.requestAnimationFrame = raf; window.cancelAnimationFrame = caf; if ('webkitRequestAnimationFrame' in window) { window.webkitRequestAnimationFrame = raf; window.webkitCancelAnimationFrame = caf; }

  const tm = new Map(); let tn = 15e8;
  const plan = r => { own.ct.call(window, r.h); if (speed) r.h = own.st.call(window, fire, Math.min(2e9, Math.max(0, (r.due - V()) / speed)), r); }, call = r => { try { r.f.apply(window, r.a); } catch (e) { fail(e); } };
  function fire(r) { if (tm.get(r.id) !== r) return; if (!speed) return; if (r.every === null) { tm.delete(r.id); return call(r); } let i = 0; do { r.due += r.every; call(r); } while (speed > 1 && ++i < 20 && tm.has(r.id) && r.due <= V()); if (!tm.has(r.id)) return; if (r.due < V()) r.due = V(); plan(r); }
  const timer = (f, d, a, every) => { d = Math.max(every ? 1 : 0, +d || 0); if (!every && d > 40 && K.hurry?.(f)) d = 1; const r = { id: ++tn, f, a, due: V() + d, every: every ? d : null, h: 0 }; mine.add(r); tm.set(r.id, r); plan(r); return r.id; }, stop = id => { const r = tm.get(+id); if (r) { tm.delete(r.id); own.ct.call(window, r.h); } else own.ct.call(window, id); };
  window.setTimeout = function setTimeout(f, d, ...a) { return typeof f === 'function' ? timer(f, d, a, false) : own.st.call(window, f, d); }; window.setInterval = function setInterval(f, d, ...a) { return typeof f === 'function' ? timer(f, d, a, true) : own.si.call(window, f, d); }; window.clearTimeout = function clearTimeout(id) { stop(id); }; window.clearInterval = function clearInterval(id) { stop(id); };
  const pace = s => { if (s === speed) return; const v = V(); vb = v; rb = real(); speed = s; acc = 0; lastV = v; for (const r of tm.values()) plan(r); };

  /* ---- fullbright: lifts the dark parts of the picture and leaves bright ones ---- */
  let sheet = null, gam = null; const NS = 'http://www.w3.org/2000/svg';
  function bright(v) {
    if (!v) { if (sheet) sheet.replaceSync(''); return; } if (!document.documentElement) return;
    if (!sheet) { sheet = new CSSStyleSheet(); document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]; }
    if (!gam?.[0]?.isConnected) { const mk = (n, a, ...c) => { const e = document.createElementNS(NS, n); for (const [k, x] of Object.entries(a)) e.setAttribute(k, x); e.append(...c); return e; }; gam = ['feFuncR', 'feFuncG', 'feFuncB'].map(n => mk(n, { type: 'gamma' })); const s = mk('svg', { width: 0, height: 0, 'aria-hidden': 'true' }, mk('filter', { id: 'glide-bright', 'color-interpolation-filters': 'sRGB', x: 0, y: 0, width: '100%', height: '100%' }, mk('feComponentTransfer', {}, ...gam))); s.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none'; document.documentElement.append(s); }
    for (const g of gam) { g.setAttribute('exponent', (1 / v).toFixed(3)); g.setAttribute('amplitude', 1); g.setAttribute('offset', (.012 * (v - 1)).toFixed(3)); } sheet.replaceSync('canvas{filter:url(#glide-bright)!important}');
  }

  /* ---- 3D games: look through walls, or see only the lines. Only solid things that the game sorts by distance; the finished picture and the buttons on it stay whole ---- */
  let xray = false, wire = false, shine = false, solid = 0; const GL = [], KINDS = [['drawElements', 1], ['drawArrays', 2], ['drawElementsInstanced', 1], ['drawArraysInstanced', 2], ['drawRangeElements', 3]];
  function hook(on) {
    if (on === !!GL.length) return; if (!on) { for (const [P, n, o, w] of GL.splice(0)) if (P[n] === w) P[n] = o; return; }
    for (const T of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) if (T) for (const [n, c] of KINDS) { const P = T.prototype, o = P[n]; if (!o) continue; const w = function () { if (mine.has(this)) return o.apply(this, arguments); if (shine) K.tune?.(this); const m = arguments[0]; if (m < 4 || m > 6 || arguments[c] <= 6 || !this.isEnabled(2929)) return o.apply(this, arguments); solid++; return xray || wire ? thin(this, o, arguments) : o.apply(this, arguments); }; P[n] = w; GL.push([P, n, o, w]); }
  }
  function thin(g, o, a) {
    if (wire) a = [3, ...Array.prototype.slice.call(a, 1)]; if (!xray || g.isEnabled(3042)) return o.apply(g, a); // already see-through: glass, smoke
    const p = x => g.getParameter(x), f = [p(0x80C9), p(0x80C8), p(0x80CB), p(0x80CA)], e = [p(0x8009), p(0x883D)], c = p(0x8005), d = p(0x0B72);
    g.enable(3042); g.blendEquation(0x8006); g.blendColor(0, 0, 0, .42); g.blendFuncSeparate(0x8003, 0x8004, 1, 1); g.depthMask(false); try { return o.apply(g, a); } finally { g.depthMask(d); g.blendFuncSeparate(...f); g.blendEquationSeparate(...e); g.blendColor(...c); g.disable(3042); }
  }

  /* ---- the mouse: free while the cheats are open, and the game doesn't notice, so it doesn't stop ---- */
  let open = false, held = null, want = null; const D = Document.prototype, lockEl = Object.getOwnPropertyDescriptor(D, 'pointerLockElement'), exit = D.exitPointerLock, ask = Element.prototype.requestPointerLock, nowLocked = () => lockEl?.get.call(document) || null, news = () => document.dispatchEvent(new Event('pointerlockchange', { bubbles: true }));
  let at = null, back = false; for (const n of ['pointermove', 'pointerdown']) addEventListener(n, e => { if (e.isTrusted) at = { x: e.clientX, y: e.clientY }; }, true); document.addEventListener('mouseleave', () => { at = null; }); addEventListener('blur', () => { if (!nowLocked()) at = null; });
  if (lockEl && ask) {
    Object.defineProperty(D, 'pointerLockElement', { ...lockEl, get() { return this === document && held ? held : lockEl.get.call(this); } });
    Element.prototype.requestPointerLock = function requestPointerLock(o) { if (!open) return ask.call(this, o); if (!held) want = this; return Promise.resolve(); };
    D.exitPointerLock = function exitPointerLock() { want = null; if (held) { held = null; return news(); } return exit.call(this); };
    addEventListener('pointerlockchange', e => { if (!held) return; e.stopImmediatePropagation(); if (back && nowLocked()) { back = false; held = null; } }, true); addEventListener('pointerlockerror', e => { if (back) e.stopImmediatePropagation(); }, true);
    for (const n of ['mousemove', 'pointermove', 'pointerrawupdate', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'click', 'dblclick', 'auxclick', 'contextmenu', 'wheel']) addEventListener(n, e => { if (held && !back && e.isTrusted) { e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault(); } }, { capture: true, passive: false });
  }
  K.free = () => { open = true; back = false; const e = nowLocked(); if (e && !held) { held = e; exit.call(document); } return !!held; };
  K.give = async () => { open = false; const e = held || want; want = null; if (!e) return false; back = !!held; try { if (!e.isConnected) throw 0; await ask.call(e); return true; } catch { back = false; if (held) { held = null; news(); } return false; } }; // it can't have the mouse back: now the game may know

  /* ---- auto clicker: where the mouse is, or straight ahead while the game holds it. Never on links, and not while the mouse is somewhere else ---- */
  let ch = 0, up = null, clicks = 0;
  function press() {
    const lk = nowLocked(); if (held || !lk && !at || document.hidden) return; let el = lk; if (!el) { el = document.elementFromPoint(at.x, at.y); while (el?.shadowRoot) { const i = el.shadowRoot.elementFromPoint(at.x, at.y); if (!i || i === el) break; el = i; } } if (!el || el.closest('a[href],iframe,input,select,textarea,form')) return;
    const o = b => ({ bubbles: true, cancelable: true, composed: true, view: window, detail: 1, clientX: at?.x || 0, clientY: at?.y || 0, screenX: screenX + (at?.x || 0), screenY: screenY + (at?.y || 0), button: 0, buttons: b }), P = b => ({ ...o(b), pointerId: 1, pointerType: 'mouse', isPrimary: true, pressure: b ? .5 : 0 });
    up?.(); el.dispatchEvent(new PointerEvent('pointerdown', P(1))); el.dispatchEvent(new MouseEvent('mousedown', o(1))); up = () => { up = null; el.dispatchEvent(new PointerEvent('pointerup', P(0))); el.dispatchEvent(new MouseEvent('mouseup', o(0))); el.dispatchEvent(new PointerEvent('click', P(0))); clicks++; }; own.st.call(window, () => up?.(), 18); return true; // held for a moment, for games that only look once per picture
  }
  K.tap = press; K.freed = () => !!held;
  const clicker = r => { own.ci.call(window, ch); ch = 0; up?.(); if (r) ch = own.si.call(window, press, 1000 / Math.min(30, Math.max(1, r))); };

  /* ---- numbers: find where the game keeps one, then change it or hold it ---- */
  let js = [], mem = [], locks = []; const VIEW = { i: Int32Array, f: Float32Array, d: Float64Array }, view = (m, y) => new VIEW[y](m.buffer, 0, Math.floor(m.buffer.byteLength / VIEW[y].BYTES_PER_ELEMENT)), same = (v, x) => v === x || typeof v === 'number' && v % 1 !== 0 && v > x - 1 && v < x + 1; // games show 57 and keep 57.3
  const get = h => { try { return h.g ? h.g() : h.p ? h.o.get(h.k) : h.o[h.k]; } catch { return undefined; } }, put = (h, v) => { try { if (h.m) { view(h.m, h.y)[h.i] = v; return; } if (h.g) h.s(v); else if (h.p) h.o.set(h.k, v); else h.o[h.k] = v; } catch { /* it doesn't let itself be changed */ } };
  const all = () => mem.reduce((n, m) => n + m.l.length, js.length), pick = n => { if (n < js.length) return js[n]; n -= js.length; for (const m of mem) { if (n < m.l.length) return { m: m.m, y: m.y, i: m.l[n] }; n -= m.l.length; } return null; }, val = h => h.m ? view(h.m, h.y)[h.i] : get(h);
  K.scan = (list, lex, mems, x) => {
    js = []; mem = []; const end = real() + 7000, buf = new Set((mems || []).map(m => m.buffer)), add = h => { if (js.length < 4e5) { mine.add(h); js.push(h); } }; let n = 0;
    for (const [k, [g, s]] of Object.entries(lex || {})) { try { if (same(g(), x)) add({ k, g, s, name: k }); } catch { /* not ready yet */ } }
    for (const o of list || []) {
      if (!(++n & 1023) && real() > end) break; if (!o || mine.has(o) || o === list || o === lex) continue;
      try {
        if (ArrayBuffer.isView(o)) { if (buf.has(o.buffer) || !(o.length > 0) || o.length > 4e6 || typeof o[0] !== 'number') continue; for (let i = 0; i < o.length; i++) if (same(o[i], x)) add({ o, k: i }); continue; }
        if (o instanceof Map) { if (o.size < 1e5) for (const [k, v] of o) if (typeof v === 'number' && same(v, x)) add({ o, k, p: true }); }
        if (Array.isArray(o) && o.length > 2e4) { if (typeof o[0] === 'number') for (let i = 0; i < o.length; i++) if (same(o[i], x)) add({ o, k: i }); continue; }
        for (const k of Object.keys(o)) { const d = Object.getOwnPropertyDescriptor(o, k); if (d && typeof d.value === 'number' && d.writable && same(d.value, x)) add({ o, k }); }
      } catch { /* something that doesn't want to be looked at */ }
    }
    for (const m of mems || []) for (const y of ['i', 'f', 'd']) { if (real() > end) break; const a = view(m, y), l = [], lo = x - 1, hi = x + 1; if (y === 'i') { if (Number.isInteger(x)) for (let i = 0; i < a.length && l.length < 3e6; i++) if (a[i] === x) l.push(i); } else for (let i = 0; i < a.length && l.length < 3e6; i++) { const v = a[i]; if (v > lo && v < hi && (v === x || v % 1 !== 0 && Math.abs(v) > 1e-3)) l.push(i); } if (l.length) mem.push({ m, y, l }); }
    return K.hits();
  };
  K.next = x => { js = js.filter(h => same(get(h), x)); mem = mem.map(g => { const a = view(g.m, g.y); return { ...g, l: g.l.filter(i => same(a[i], x)) }; }).filter(g => g.l.length); return K.hits(); };
  const kind = h => { if (h.name) return h.name; if (h.m) return 'Memory'; const k = String(h.k), c = h.o?.constructor?.name; return (Array.isArray(h.o) || ArrayBuffer.isView(h.o) ? 'List, place ' + (+h.k + 1) : k) + (c && c.length > 2 && !/^(Object|Array|Map|Window)$|Array$/.test(c) ? ' of ' + c : ''); };
  K.hits = () => { const n = all(), l = []; if (n <= 12) for (let i = 0; i < n; i++) { const h = pick(i); l.push({ n: kind(h).slice(0, 40), v: Number(val(h)), lock: locks.some(z => z.o === h.o && z.k === h.k && z.i === h.i && z.m === h.m && z.y === h.y && z.name === h.name) }); } return { n, l }; };
  let lt = 0; const keep = () => { for (const z of locks) put(z, z.v); };
  K.put = (i, v, lock) => { const h = pick(i); if (!h) return null; put(h, v); locks = locks.filter(z => !(z.o === h.o && z.k === h.k && z.i === h.i && z.m === h.m && z.y === h.y && z.name === h.name)); if (lock) { const z = { ...h, v }; mine.add(z); locks.push(z); } own.ci.call(window, lt); lt = locks.length ? own.si.call(window, keep, 40) : 0; return K.hits(); };
  K.forget = () => { js = []; mem = []; }; K.letgo = () => { locks = []; own.ci.call(window, lt); lt = 0; };

  /* ---- playing with others, seen from inside ---- */
  let peer = false; for (const n of ['RTCPeerConnection', 'WebTransport']) if (window[n]) window[n] = new Proxy(window[n], { construct(T, a, N) { peer = true; return Reflect.construct(T, a, N); } });

  let lift = 0, liftT = 0; const lighten = () => bright(shine && !K.real?.() ? Math.min(lift, 2.2 + (lift - 2.2) * .5) : 0); // real light in the game when there is a way, and otherwise a brighter picture
  K.set = s => { pace(s.speed); lift = s.bright; shine = !!s.bright; xray = !!s.xray; wire = !!s.wire; hook(xray || wire || shine); K.deepset?.(s); own.ci.call(window, liftT); if (shine) { own.st.call(window, lighten, K.seen?.().engine ? 160 : 0); liftT = own.si.call(window, lighten, 500); } else bright(0); clicker(s.click); };
  K.look = () => { const pic = [...document.querySelectorAll('canvas')].some(c => { const r = c.getBoundingClientRect(); return r.width * r.height > innerWidth * innerHeight * .1; }); return { pic, peer, held: !!held, clicks, locks: locks.length, seen: K.seen?.() || null }; };
  K.deep = () => new Promise(done => { const had = GL.length, n = solid; hook(true); own.st.call(window, () => { const r = solid > n; if (!had && !xray && !wire && !shine) hook(false); done(r); }, 420); });
}
module.exports = `(${page})();`;
