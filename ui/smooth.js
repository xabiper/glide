'use strict';
/* ---------- the auto optimizer ----------
   Watches what each tab costs. A heavy page in front is made lighter (see the end of src/guest.js), and Glide's own moving theme behind it holds still. A hidden tab that keeps working hard is
   paused, exactly as it is, until you look at it again. If the computer runs out of memory, tabs you haven't touched for a while are closed until you come back to them. */
const Smooth = (() => {
  const HOT = 60, HARD = 20, LONG = 300, SHORT = 60, cfg = () => S.settings.smooth = { on: true, off: [], ...S.settings.smooth }, hostHere = t => hostOf(t?.url || ''), offHere = t => cfg().off.includes(hostHere(t)); // in percent of one processor core, and seconds
  const DELICATE = /(^|\.)(docs\.google\.com|figma\.com|canva\.com|onenote\.com|office\.com|officeapps\.live\.com|onedrive\.live\.com|cloud\.microsoft|sharepoint\.com)$/; // these keep their own books of what is where on the page
  const told = new Set(); let all = { cpu: 0, mb: 0 }, memAt = 0, card = null, near = false;
  const page = t => live(t) && /^https?:/.test(t.url) && !t.mus && !Music.is(t) && !t.found && !t.errEl, did = t => !!(t?.light && t.light.done && (t.light.rested || t.light.clips || t.light.held)) || Games.lighter(t), holds = t => !!t?.light?.go || Games.on(t);

  function load(m) {
    all = { cpu: m.all, mb: m.mb }; const by = new Map(m.list.map(x => [x.id, x])), vis = visible(), now = Date.now();
    for (const t of T.values()) { const x = t.wv && by.get(t.wcId); t.cpu = x ? x.cpu : 0; t.mb = x ? x.mb : 0; t.alone = !x || x.alone; }
    if (cfg().on) {
      for (const t of vis) { if (!page(t) || t.loading || now - (t.loadedAt || now) < 5000 || offHere(t)) { t.hot = 0; continue; } Games.tick(t); t.hot = t.cpu >= HOT ? (t.hot || 0) + 1 : Math.max(0, (t.hot || 0) - 1); if (t.hot >= 2) lighten(t); else if (t.light?.go) { t.light.cool = t.cpu < 25 ? (t.light.cool || 0) + m.dt : 0; if (t.light.cool > 60) { t.light.go = false; Glass.kick(); } } } // calm for a minute: the theme may move again
      near = vis.some(t => t?.light?.go || Games.on(t)); const rush = vis.some(Games.busy); for (const t of T.values()) if (!vis.includes(t)) { t.hard = page(t) && idle(t) && t.nap !== 'still' && t.alone && t.cpu >= HARD ? (t.hard || 0) + m.dt : Math.max(0, (t.hard || 0) - m.dt); if (t.hard > (rush ? 14 : near ? SHORT : LONG) && !offHere(t)) { t.hard = 0; pause(t); } }
      if (now - memAt > 30000 && m.mb > 1200) { memAt = now; glide.smooth('tight').then(v => v && room()); }
    }
    if (card?.isConnected && !popEl.hidden) card.fill(); else if (card) { card = null; pace(); }
  }
  const heard = (t, what, a) => { if (what === 'light-lag') { if (cfg().on && page(t) && !t.loading && Date.now() - (t.loadedAt || 0) > 5000 && visible().includes(t) && !offHere(t)) lighten(t); return; } if (!t.light) return; if (what === 'light-go') { t.light.go = true; t.light.held = Glass.B.has(t); } if (what === 'light-did') { Object.assign(t.light, { done: true, rested: a.rested | 0, clips: a.clips | 0, before: a.before | 0, after: a.after | 0 }); paintBar(); if (t.light.asked) did(t) ? tell(t) : toast('Nothing on this page could rest. What it does itself is the heavy part', { ic: 'gauge', key: 'light' }); else if (did(t) && better(t.light) && !told.has(hostHere(t))) { told.add(hostHere(t)); tell(t); } /* only when you can feel it; otherwise the small sign is enough */ } };
  function lighten(t, asked) { if (!page(t) || t.light || Games.on(t)) return false; t.light = { at: Date.now(), asked }; t.wv.send('light', true, !DELICATE.test(hostHere(t))); return true; }
  function undo(t) { Games.off(t); if (!t.light) return paintBar(); t.light = null; t.hot = 0; if (live(t)) t.wv.send('light', false); Glass.kick(); paintBar(); }
  const left = t => { Games.left(t); if (t.light) { t.light = null; if (t === target()) paintBar(); } t.hot = t.hard = 0; }; // another page, so it starts over
  const better = l => l.before && l.after >= l.before * 1.2 && l.before < 50, words = l => better(l) ? `from ${l.before} to ${l.after} frames a second` : 'the parts you can’t see are resting';
  function tell(t) { if (!t.light || !did(t)) return; toast(better(t.light) ? `${hostHere(t)} was heavy. It runs smoother now, ${words(t.light)}` : `${hostHere(t)} is heavy, so ${t.light.rested || t.light.clips ? words(t.light) : 'the theme behind it holds still'}`, { ic: 'gauge', ms: 5200, key: 'light', action: ['Undo', () => setOff(t, true)] }); }
  async function pause(t, asked) {
    if (!idle(t) || !live(t)) return 'busy'; const wv = t.wv; if (!asked && await glide.busy(t.wcId)) return 'busy'; if (t.wv !== wv || !idle(t)) return 'busy'; // somebody is in the middle of something there
    const v = t.view.style; v.visibility = 'visible'; await new Promise(r => setTimeout(r, 120)); v.visibility = ''; if (t.wv !== wv || !idle(t)) return 'busy'; // after its picture was taken a hidden page still thinks it is on screen, see sleep()
    const r = await glide.smooth('freeze', t.wcId); if (r !== true) return r || 'no'; if (t.wv !== wv || visible().includes(t)) { glide.smooth('wake', t.wcId); return 'busy'; } t.nap = 'still'; paintTab(t);
    if (!asked) { const h = hostHere(t); toast(`${h} kept working hard in the background, so it’s paused until you open it`, { ic: 'gauge', ms: 7000, key: 'pause', action: ['Keep it going', () => { setOff(t, true); go(t); }] }); } return true;
  }
  function go(t) { if (t.nap === 'still') { t.nap = null; t.hard = 0; glide.smooth('wake', t.wcId); paintTab(t); } }
  async function room() { const now = Date.now(), t = [...T.values()].filter(t => idle(t) && now - (t.last || 0) > 6e5 && !offHere(t)).sort((a, b) => (b.mb || 0) - (a.mb || 0))[0]; if (t) await sleep(t, true); } // one at a time

  const pace = () => glide.smooth('watch', card ? 1500 : cfg().on ? 4000 : 0);
  function turn(on) { cfg().on = on; if (!on) for (const t of T.values()) { undo(t); go(t); } Games.push(); pace(); save(); }
  function setOff(t, off) { const l = cfg().off, k = hostHere(t), i = l.indexOf(k); if (off && i < 0) l.push(k); if (!off && i >= 0) l.splice(i, 1); if (off) for (const x of T.values()) if (hostHere(x) === k) { undo(x); go(x); } Games.push(); save(); }

  const sw = (on, name, f) => h('button.sw' + (on ? '.on' : ''), { role: 'switch', 'aria-checked': String(on), 'aria-label': name, onclick: e => { const v = !e.currentTarget.classList.contains('on'); e.currentTarget.classList.toggle('on', v); e.currentTarget.setAttribute('aria-checked', String(v)); f(v); } });
  const row = t => page(t) && h('div.line.lt', {}, h('span', {}, 'Auto optimizer', h('small', {}, !cfg().on ? 'Off in Settings' : offHere(t) ? 'Leaves this site alone' : Games.on(t) ? 'Makes room for the game' : did(t) ? 'Made lighter: ' + (t.light.rested || t.light.clips ? words(t.light) : 'the theme holds still') : t.light?.done ? 'Heavy, but nothing here could rest' : 'Steps in when this page gets heavy')), sw(cfg().on && !offHere(t), 'Auto optimizer on this site', v => { if (v && !cfg().on) turn(true); setOff(t, !v); }));
  const level = c => c >= 150 ? ['Very heavy', 3] : c >= HOT ? ['Heavy', 3] : c >= 20 ? ['Busy', 2] : c >= 4 ? ['Light', 1] : ['Quiet', 0], size = mb => mb >= 1000 ? (mb / 1024).toFixed(1) + ' GB' : mb + ' MB';
  function list() { return [...T.values()].filter(t => t.wv && page(t)).sort((a, b) => (b.cpu || 0) - (a.cpu || 0) || (b.mb || 0) - (a.mb || 0)); }
  function panel() { // every open tab and what it costs
    const rows = h('div.spd'), sum = h('span', {}, 'Measuring…'); let was = '';
    card = h('div', {}, h('div.pop-h', {}, icon('gauge'), h('div', {}, h('b', {}, 'What each tab costs'), sum)), rows, h('div.line', {}, h('span', {}, 'Auto optimizer'), sw(cfg().on, 'Auto optimizer', turn)));
    card.fill = () => {
      const l = list().slice(0, 9), k = l.map(t => [t.id, t.nap, !!t.light, Games.on(t), visible().includes(t)].join()).join('|'); sum.textContent = `Glide in all: ${size(all.mb)}, ${level(all.cpu / 2)[0].toLowerCase()}`;
      if (k !== was) { was = k; rows.replaceChildren(...(l.length ? l.map(t => { const v = visible().includes(t), b = h('b', {}, t.title || hostHere(t)), i = h('i.bar', {}, h('u')), s = h('small'); const el = h('div.sp1', { 'data-t': t.id }, fav(t.icon, hostHere(t)), h('div', {}, b, i, s), v ? !t.light && !Games.on(t) && h('button.link', { onclick: () => { if (offHere(t)) setOff(t, false); lighten(t, true); card.fill(); } }, 'Lighten') : t.nap === 'still' ? h('button.link', { onclick: () => { go(t); card.fill(); } }, 'Resume') : h('button.link', { onclick: async () => { const r = await pause(t, true); if (r !== true) toast(r === 'trusted' ? 'This one can ring or notify you, so it stays on' : 'This tab is in use right now', { ic: 'gauge' }); card?.fill(); } }, 'Pause')); el.up = () => { const [w, n] = level(t.cpu || 0); el.dataset.n = n; i.firstChild.style.transform = `scaleX(${clamp(Math.log2(1 + (t.cpu || 0)) / 8, .02, 1).toFixed(3)})`; s.textContent = `${t.nap === 'still' ? 'Paused' : Games.on(t) ? 'Game, ' + Games.about(t) : did(t) ? w + ', made lighter' : w} · ${size(t.mb || 0)}`; }; return el; }) : [h('p.none', {}, 'No pages are open.')])); }
      for (const e of rows.children) e.up?.();
    };
    card.fill(); pop($('#addr'), card); pace();
  }
  async function tool({ do: what = 'list', tab }) { // for the assistant
    const t = tab ? [...T.values()].find(x => x.id === tab) : target(); if (what === 'on' || what === 'off') { turn(what === 'on'); return `The auto optimizer is ${what}.`; } if (what !== 'list' && !page(t)) return { error: 'That tab has no website open.' };
    if (what.startsWith('game_')) { if (!Games.on(t)) return { error: 'No game is running in front in that tab.' }; const v = { game_auto: 'Auto', game_sharp: 'Sharp', game_smooth: 'Smooth' }[what]; return await Games.set(t, v) === true ? `Done. The game’s picture is on ${v}.` : `Set to ${v}. This game only changes when it starts again, so ask them before reloading the page.`; } if (what === 'lighten') { if (Games.on(t)) return `It is a game: ${Games.about(t)}. Glide already makes room for it. game_smooth draws it less sharp, so it runs smoother.`; setOff(t, false); if (t.light) return 'It was made lighter already.'; if (!visible().includes(t)) return { error: 'Only a page in front can be made lighter. A hidden one can be paused.' }; lighten(t); for (let i = 0; i < 50 && !t.light?.done; i++) await new Promise(r => setTimeout(r, 100)); return did(t) ? `Done: ${words(t.light)}.` : 'There was nothing on this page that could rest. What it does itself is the heavy part.'; }
    if (what === 'pause') { const r = await pause(t, true); return r === true ? 'Paused. It goes on when they open it.' : { error: r === 'trusted' ? 'It can ring or notify them, so it stays on.' : 'That tab is in front or in use.' }; } if (what === 'leave_alone') { setOff(t, true); return `${hostHere(t)} is left alone from now on.`; }
    if (!list().some(x => x.mb)) await new Promise(r => { pace(); setTimeout(r, 4300); }); return list().map(x => `${x.id}: ${x.title || hostHere(x)} (${hostHere(x)}): ${level(x.cpu || 0)[0].toLowerCase()}, ${x.cpu || 0}% of one core, ${size(x.mb || 0)}${visible().includes(x) ? ', in front' : x.nap === 'still' ? ', paused' : ''}${Games.on(x) ? `, a game at ${Games.about(x)}` : did(x) ? ', made lighter' : ''}`).join('\n') + `\nGlide in all: ${size(all.mb)}. Auto optimizer: ${cfg().on ? 'on' : 'off'}.` || 'No pages are open.';
  }
  return { cfg, load, heard, left, did, holds, tell, row, panel, turn, setOff, lighten, pause, go, room, tool, begin: () => { Games.begin(); pace(); }, get card() { return card; } };
})();
