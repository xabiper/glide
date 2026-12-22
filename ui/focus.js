'use strict';
/* Focus: a timer you start yourself. It shows in the sidebar, and if you want, sites that pull you away get covered until it's over. */
const Focus = (() => {
  const box = $('#focus'), SITES = 'tiktok.com, instagram.com, snapchat.com, x.com, twitter.com, reddit.com, twitch.tv, discord.com, netflix.com, www.roblox.com, youtube.com/shorts'; let ui = null, last = '';
  const now = () => S.focus, left = f => Math.max(0, f.paused ?? f.end - Date.now()), mmss = ms => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }, mins = ms => { const m = Math.max(1, Math.round(ms / 6e4)); return `${m} minute${m === 1 ? '' : 's'}`; };
  const list = () => (S.settings.focusSites ?? SITES).split(/[\s,]+/).map(x => x.replace(/^https?:\/\//, '').replace(/\/+$/, '').toLowerCase()).filter(Boolean);
  const hit = url => { let u; try { u = new URL(url); } catch { return null; } const host = u.hostname.replace(/^www\./, ''); return list().find(x => { const [hh, ...p] = x.split('/'), want = hh.replace(/^www\./, ''), path = '/' + p.join('/'); return (hh.startsWith('www.') ? host === want : host === want || host.endsWith('.' + want)) && (p.length ? u.pathname === path || u.pathname.startsWith(path + '/') : true); }) || null; };
  const ring = (r, w) => { const n = 2 * Math.PI * r, s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), d = (r + w) * 2; s.setAttribute('viewBox', `0 0 ${d} ${d}`); s.setAttribute('class', 'fring'); for (const c of ['a', 'b']) { const e = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); for (const [k, v] of [['cx', d / 2], ['cy', d / 2], ['r', r], ['class', c], ['stroke-width', w]]) e.setAttribute(k, v); if (c === 'b') { e.setAttribute('stroke-dasharray', n); s.set = p => e.setAttribute('stroke-dashoffset', n * (1 - p)); } s.append(e); } return s; };

  function begin({ minutes = 25, goal = '', block = true, rest = false } = {}) {
    if (PRIVATE) return; minutes = clamp(Math.round(minutes) || 25, 1, 240); S.focus = { goal: String(goal).trim().slice(0, 80), len: minutes * 6e4, end: Date.now() + minutes * 6e4, block: !!block && !rest, rest, paused: null, slips: 0 }; for (const t of T.values()) t.pass = 0; if (!rest) S.settings.focusLast = { minutes, block: !!block }; Sound.ui('on'); build(); tick(); save();
  }
  function stop() { if (!now()) return; S.focus = null; Sound.ui('off'); paint(); veils(); greet(); save(); }
  function pause(v = now()?.paused == null) { const f = now(); if (!f) return; if (v && f.paused == null) f.paused = left(f); else if (!v && f.paused != null) { f.end = Date.now() + f.paused; f.paused = null; } Sound.ui('tick'); build(); tick(); save(); }
  function finish() {
    const f = now(), m = Math.round(f.len / 6e4); S.focus = null; if (!f.rest) { S.focusLog = [...(S.focusLog || []), { at: Date.now(), m, goal: f.goal }].slice(-300); } save(); paint(); veils(); greet(); Sound.ui('done'); World.burst?.();
    const what = f.goal ? ` on ${f.goal}` : '', text = f.rest ? 'Break’s over' : `Done: ${m} minutes${what}`; glide.notify(text, f.rest ? 'Ready for another round?' : 'Time for a break.');
    toast(text, { ic: f.rest ? 'timer' : 'check', ms: 60000, action: f.rest ? ['Go again', () => begin({ ...S.settings.focusLast })] : ['5 minute break', () => begin({ minutes: 5, rest: true })] });
  }
  const today = () => { const d = new Date().toDateString(), l = (S.focusLog || []).filter(x => new Date(x.at).toDateString() === d); return { n: l.length, m: l.reduce((a, x) => a + x.m, 0) }; };

  /* ---- the row in the sidebar ---- */
  function build() {
    const f = now(); if (!f) return paint(); const r = ring(9, 2.5), t = h('b.ft'), g = h('span.t', {}, f.goal || (f.rest ? 'Break' : 'Focus')), p = f.paused != null;
    ui = { r, t }; box.replaceChildren(h('div', {}, h('div.fc1' + (p ? '.held' : ''), { onclick: e => { if (!e.target.closest('.ib')) setup(e.currentTarget); } }, r, g, t, h('button.ib', { 'data-tip': p ? 'Carry on' : 'Pause', 'aria-label': p ? 'Carry on' : 'Pause', onclick: () => pause() }, icon(p ? 'play' : 'pause').firstChild), h('button.ib', { 'data-tip': 'Stop', 'aria-label': 'Stop focus', onclick: stop }, icon('x').firstChild)))); requestAnimationFrame(paint);
  }
  const paint = () => { const f = now(); box.classList.toggle('on', !!f); if (!f || !ui) return; ui.t.textContent = mmss(left(f)); ui.r.set(left(f) / f.len); };

  /* ---- covering the sites that pull you away ---- */
  function veil(t, site) {
    const f = now(), r = ring(54, 5), n = h('b'), at = h('div.fveil', {}, h('div', {}, h('div.big', {}, r, n), h('h2', {}, f.goal ? `You’re on: ${f.goal}` : 'You’re focusing'), h('p'), h('div.r', {}, h('button.btn.pri', { onclick: () => { Sound.ui('tick'); if (t === peek) closePeek(); else if (t.ready && t.wv.canGoBack() && !hit(t.lastGood || '')) { t.wv.goBack(); } else closeTab(t); } }, 'Back to it'), h('button.btn', { onclick: () => { t.pass = Date.now() + 3e5; f.slips++; veils(); save(); } }, '5 minutes here'))));
    at.upd = () => { r.set(left(f) / f.len); n.textContent = mmss(left(f)); $('p', at).textContent = `${site[0].toUpperCase() + site.slice(1)} will still be there in ${mins(left(f))}.`; }; at.upd(); return at;
  }
  function veils() {
    const f = now(), on = f && f.block && f.paused == null, see = new Set(visible()); if (peek) see.add(peek);
    for (const t of [...T.values(), ...(peek ? [peek] : [])]) {
      const site = on && t.view && !isStart(t) && !(t.pass > Date.now()) && hit(t.url); if (!site) { if (t.veil) { const v = t.veil; t.veil = null; if (t.ready) t.wv.setAudioMuted(!!t.muted); anim(v, [{ opacity: 1 }, { opacity: 0 }], 220).onfinish = () => v.remove(); } continue; }
      if (t.veil && !t.veil.isConnected) t.veil = null; if (!t.veil && see.has(t)) { t.veil = veil(t, hostOf(t.url).replace(/\.(com|tv|net|org)$/, '')); t.view.append(t.veil); anim(t.veil, [{ opacity: 0 }, { opacity: 1 }], 320); if (t.ready) { t.wv.setAudioMuted(true); if (t.playing) run(t, PageTools.toggleMedia, true); } } else t.veil?.upd();
    }
  }
  function tick() { if (!S || !booted) return; const f = now(); if (!f) return; if (left(f) <= 0) return finish(); paint(); veils(); const k = mins(left(f)); if (k !== last) { last = k; greet(); } }
  setInterval(tick, 500);

  /* ---- the little card where you set it up ---- */
  function setup(anchor = $('#addr'), o = {}) {
    if (PRIVATE) return; const f = now(), L = S.settings.focusLast || {}, opt = { goal: f?.goal || '', minutes: L.minutes || 25, block: L.block ?? true, ...o }, T_ = { '15': 15, '25': 25, '45': 45, '60': 60 }, d = today();
    const go = () => { hidePop(); begin(opt); }, inp = h('input.name', { placeholder: 'What are you working on?', value: opt.goal, maxLength: 80, spellcheck: true, 'aria-label': 'What are you working on', oninput: () => { opt.goal = inp.value; }, onkeydown: e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); go(); } } });
    const num = h('input.fnum', { value: opt.minutes, inputMode: 'numeric', maxLength: 3, 'aria-label': 'Minutes', oninput: () => { num.value = num.value.replace(/\D/g, ''); if (+num.value) opt.minutes = +num.value; $$('.fmin .seg button').forEach(b => b.classList.toggle('on', b.textContent === num.value)); }, onfocus: () => setTimeout(() => num.select()) });
    const sites = h('textarea.fsites', { value: S.settings.focusSites ?? SITES, spellcheck: false, 'aria-label': 'Sites to cover', hidden: true, oninput: () => { S.settings.focusSites = sites.value; save(); } }), sw = h('button.sw' + (opt.block ? '.on' : ''), { role: 'switch', 'aria-label': 'Cover sites that pull you away', onclick: () => { opt.block = !opt.block; sw.classList.toggle('on', opt.block); } });
    pop(anchor, h('h4', {}, f ? 'Start a new timer' : 'Focus'), inp, h('div.fmin', {}, seg(Object.keys(T_), String(opt.minutes), v => { opt.minutes = +v; num.value = v; }), num, h('span', {}, 'min')), h('div.line', {}, h('span', {}, 'Cover sites that pull me away'), sw), h('button.link.fedit', { onclick: () => { sites.hidden = !sites.hidden; if (!sites.hidden) sites.focus(); } }, 'Which sites'), sites,
      h('button.btn.pri.wide', { onclick: go }, 'Start'), d.n > 0 && h('p.tiny', {}, `Today: ${d.n} session${d.n > 1 ? 's' : ''}, ${d.m} minutes`)); inp.focus();
  }
  // "/focus 25 math homework"
  const parse = s => { const m = s.match(/\b(\d{1,3})\s*(?:minutes?|mins?|m)?\b/i), goal = (m ? s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length) : s).replace(/^\s*(?:for|on)\s+|\s+(?:for|on)\s*$/gi, ' ').replace(/\s+/g, ' ').trim().replace(/^(?:for|on)\s+/i, ''); return { ...(m ? { minutes: +m[1] } : {}), goal }; };
  const start = () => { if (now()) { build(); tick(); } }; // carries on after a restart
  const line = () => { const f = now(); return f && f.paused == null ? f.rest ? `Break, ${mins(left(f))} left.` : `${mins(left(f))[0].toUpperCase() + mins(left(f)).slice(1)} left${f.goal ? ' on ' + f.goal : ''}.` : ''; };
  return { begin, stop, pause, setup, parse, start, line, today, hit, tick, get on() { return !!now(); }, left: () => now() ? left(now()) : 0 };
})();
