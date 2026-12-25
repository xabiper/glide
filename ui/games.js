'use strict';
/* ---------- games on websites ----------
   A game is one big picture that is drawn anew all the time, so there is nothing out of sight that could rest. What helps: Glide's theme holds still, hidden tabs that work hard make room sooner,
   and if it still can't keep up, the game draws a little less sharp, only as much as it needs. Undone when that doesn't help. The hands are in src/games.js. */
const Games = (() => {
  const NOT = /(^|\.)(google\.[a-z.]+|figma\.com|canva\.com|openstreetmap\.org|bing\.com|apple\.com|mapbox\.com|miro\.com|photopea\.com|excalidraw\.com|tldraw\.com|office\.com|live\.com|cloud\.microsoft|sharepoint\.com|youtube\.com|adobe\.com|tradingview\.com)$/; // big pictures, but no games: there sharpness counts
  const LOW = 50, WEEK = 7 * 864e5, c = () => { const s = Smooth.cfg(); s.games ||= {}; s.px ||= {}; return s; }, keyOf = u => { try { const l = new URL(u); return l.host.replace(/^www\./, '') + l.pathname.replace(/\/(index\.html?)?$/, ''); } catch { return ''; } }, wait = ms => new Promise(r => setTimeout(r, ms)), soft = real => real >= 1.5 ? .75 : .6, neat = x => Math.round(x * 20) / 20, half = real => Math.max(soft(real), neat(real / 2));
  const how = t => c().games[keyOf(t.url)] || 'Auto', on = t => !!t?.gm?.on && !t.errEl, busy = t => on(t) && t.gm.fps < 55, lighter = t => !!(on(t) && t.gm.px);
  const ok = t => c().on && live(t) && /^https?:/.test(t.url) && !t.mus && !t.found && !t.errEl && !t.loading && !NOT.test(hostOf(t.url)) && !c().off.includes(hostOf(t.url)) && visible().includes(t) && !Cheats.fast(t); // its clock isn't the real one while somebody plays with the speed
  function push() { const o = {}, now = Date.now(), s = c(); for (const [k, v] of Object.entries(s.px)) if (now - v.at > WEEK) delete s.px[k]; else if (v.r) o[k] = v.r; for (const [k, v] of Object.entries(s.games)) if (v === 'Sharp') delete o[k]; else if (v === 'Smooth') o[k] = half(devicePixelRatio); for (const k of Object.keys(o)) if (!s.on || s.off.includes(k.split('/')[0])) delete o[k]; return glide.smooth('known', o); } // after a week it gets to try being sharp again
  const keep = (t, r, was) => { const s = c(), l = Object.keys(s.px); if (l.length > 80) delete s.px[l[0]]; s.px[keyOf(t.url)] = { r, was, at: Date.now() }; push(); save(); };

  function tick(t) { // about every four seconds, for each page in front
    if (!ok(t) || t.gm?.busy || Date.now() < (t.gm?.next || (t.loadedAt || Date.now()) + 2500)) return; const g = t.gm ||= { fps: 0, low: 0, steps: 0 }; g.busy = true; check(t, g).catch(() => {}).finally(() => { g.busy = false; });
  }
  async function look(t, g) { const r = await glide.smooth('game', t.wcId); return t.gm === g && ok(t) ? r : null; }
  async function check(t, g) {
    const r = await look(t, g); if (t.gm !== g) return; if (!r || r.turns < .6 && r.fps >= 45) { g.miss = (g.miss || 0) + 1; g.on = false; g.next = Date.now() + Math.min(40000, 2500 * g.miss); return; } // a picture that stands still is no game
    g.miss = 0; g.on = true; g.fps = r.fps; g.real = r.real; g.next = Date.now() + 9000; const k = keyOf(t.url), was = c().px[k]; if (!g.px && how(t) !== 'Sharp') { const v = how(t) === 'Smooth' ? half(r.real) : was?.r; if (v && v < r.real) { g.px = v; g.old = was?.was || 0; g.fresh = true; } }
    if (g.fresh) { if (r.fps < LOW && ++g.low < 2) { g.next = Date.now() + 2000; return; } g.fresh = false; g.low = 0; if (how(t) === 'Auto' && g.old) { if (r.fps >= g.old * 1.1 || r.fps >= 55) tell(t, g.old, r.fps); else { keep(t, 0, g.old); g.px = 0; g.done = true; await glide.smooth('px', t.wcId, 0); } } paintBar(); return; } // it started lighter this time: did that help?
    paintBar(); if (r.fps >= LOW) { g.low = 0; return; } if (how(t) !== 'Auto' || g.done || was && !was.r) return; if (++g.low < 2) { g.next = Date.now() + 2000; return; } // once can be anything, like a level that loads
    g.low = 0; await ease(t, g, r);
  }
  async function ease(t, g, r) {
    const first = r.fps, real = r.real, least = soft(real), before = g.px || 0; let fps = r.fps, kept = before;
    for (let i = 0; i < 3 && fps < LOW; i++) {
      const cur = g.px || real, to = i && kept === before ? Math.min(half(real), cur) : Math.max(least, neat(Math.min(cur * .9, cur * Math.sqrt(Math.max(fps, 6) / 58)))); if (to >= cur) break;
      const x = await glide.smooth('px', t.wcId, to); if (t.gm !== g) return; if (!x || x.moved) break;
      if (!x.changed) { await glide.smooth('px', t.wcId, kept); g.done = true; keep(t, to, first); return offer(t, first); } // it only looks when it starts
      g.px = to; await wait(1200); const y = await look(t, g); if (t.gm !== g) return; if (!y) break; if (y.fps >= fps * 1.1 || y.fps >= 55) { fps = y.fps; kept = to; }
    }
    if (g.px !== kept) { g.px = kept; await glide.smooth('px', t.wcId, kept); if (t.gm !== g) return; } g.fps = fps; if (fps < LOW) g.done = true; // sharper again if it didn't help: then it's the thinking that is slow, not the drawing
    if (kept !== before) { keep(t, kept, first); tell(t, first, fps); } else if (!before) keep(t, 0, first); paintBar(); Glass.kick();
  }
  const name = t => clip(t.title || hostOf(t.url)), clip = s => s.length > 40 ? s.slice(0, 38).trim() + '…' : s;
  function tell(t, a, b) { toast(`${name(t)} runs smoother: from ${a} to ${b} frames a second. It draws a little less sharp`, { ic: 'gauge', ms: 7000, key: 'game', action: ['Undo', () => set(t, 'Sharp')] }); }
  function offer(t, fps) { toast(fps ? `${name(t)} runs at ${fps} frames a second. It can be smoother and a little less sharp if it starts again` : `${name(t)} changes when it starts again`, { ic: 'gauge', ms: 12000, key: 'game', action: ['Restart', () => live(t) && t.wv.reload()] }); } // never by itself: they could be in the middle of a level
  async function set(t, v) { // Auto, Sharp or Smooth, for this game
    const s = c(), k = keyOf(t.url), g = t.gm; if (v === 'Auto') delete s.games[k]; else s.games[k] = v; if (v !== 'Smooth') delete s.px[k]; push(); save(); if (!g) return true; g.done = g.fresh = false; g.low = 0; g.next = Date.now() + 1500; const r = v === 'Smooth' ? half(g.real || devicePixelRatio) : 0, was = g.px || 0; if (r === was) return true;
    const x = await glide.smooth('px', t.wcId, r); if (t.gm !== g) return true; g.px = x?.changed ? r : was; if (x && !x.changed) { await glide.smooth('px', t.wcId, was); offer(t); } paintBar(); return x?.changed ? true : 'restart';
  }
  const about = t => !on(t) ? '' : `${t.gm.fps} frames a second${t.gm.px ? ', less sharp' : ''}`;
  const row = t => on(t) && h('div.line.lt.gmp', {}, h('span', {}, 'Game picture', h('small', {}, about(t))), seg(['Auto', 'Sharp', 'Smooth'], how(t), v => set(t, v)));
  function off(t) { if (!t.gm) return; const g = t.gm; t.gm = null; if (g.px && live(t)) glide.smooth('px', t.wcId, 0); }
  return { tick, on, busy, lighter, how, set, row, about, off, push, keyOf, left: t => { t.gm = null; }, begin: push };
})();
