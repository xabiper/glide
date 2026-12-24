'use strict';
/* Timers: rows in the sidebar and the card where you set one. src/timers.js keeps the time and rings. */
const Timers = (() => {
  const box = $('#timers'), op = (n, a) => glide.timers(n, a).catch(e => { toast(String(e.message).replace(/^.*Error: /, ''), { ic: 'timer' }); }); let list = [], conf = { snooze: 5, sound: 'Beeps', loud: 90 }, sounds = ['Beeps', 'Pulse', 'Bell'], got = 0, rows = new Map(), keep = null, cx = null, trying = null;
  if (PRIVATE) return { setup() {}, on() {}, parse: () => ({}), begin() {}, start() {}, get list() { return []; } };
  const pickAll = e => { const n = e.target; if (e.type === 'focus') setTimeout(() => document.activeElement === n && n.select()); else if (n.selectionStart === n.selectionEnd) n.select(); };
  const left = x => x.rang ? 0 : x.paused ?? Math.max(0, x.end - Date.now()), clockAt = t => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const show = ms => { const s = Math.ceil(ms / 1000), h_ = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), z = String(s % 60).padStart(2, '0'); return h_ ? `${h_}:${String(m).padStart(2, '0')}:${z}` : `${m}:${z}`; };
  const ring = () => { const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), n = 2 * Math.PI * 9; s.setAttribute('viewBox', '0 0 23 23'); s.setAttribute('class', 'fring'); for (const c of ['a', 'b']) { const e = document.createElementNS(NS, 'circle'); for (const [k, v] of [['cx', 11.5], ['cy', 11.5], ['r', 9], ['class', c], ['stroke-width', 2.5]]) e.setAttribute(k, v); if (c === 'b') { e.setAttribute('stroke-dasharray', n); s.set = p => e.setAttribute('stroke-dashoffset', n * (1 - p)); } s.append(e); } return s; };
  const btn = (ic, tip, f) => h('button.ib', { 'data-tip': tip, 'aria-label': tip, onclick: e => { e.stopPropagation(); f(); } }, icon(ic).firstChild);

  /* ---- the rows ---- */
  function row(x) {
    const r = ring(), t = h('b.ft'), hold = x.paused != null, el = h('div.fc1' + (hold ? '.held' : '') + (x.rang ? '.rings' : ''), { onclick: e => setup(e.currentTarget) }, x.rang ? h('span.fb', {}, icon('bell').firstChild) : r, h('span.t', {}, x.name || (x.at ? 'Alarm' : 'Timer')), ...(x.rang ? [h('button.ta', { onclick: e => { e.stopPropagation(); op('snooze', { id: x.id, minutes: conf.snooze }); } }, `Snooze ${conf.snooze}`), h('button.ta.hot', { onclick: e => { e.stopPropagation(); op('remove', { id: x.id }); } }, 'Dismiss')] : [t, !x.at && btn(hold ? 'play' : 'pause', hold ? 'Carry on' : 'Pause', () => op('pause', { id: x.id, on: !hold })), btn('x', 'Remove', () => op('remove', { id: x.id }))].filter(Boolean)));
    if (x.at && !x.rang) el.dataset.tip = `Rings at ${clockAt(x.end)}`; return { el, r, t, x, key: JSON.stringify([x.name, x.paused, x.rang, x.end, x.rang && conf.snooze]) };
  }
  function paint() {
    const l = [...list].sort((a, b) => !!b.rang - !!a.rang || left(a) - left(b)), inner = keep ||= h('div', {}, h('div.tl')), holder = inner.firstChild; if (!inner.isConnected) box.replaceChildren(inner); box.classList.toggle('on', !!l.length); if (!l.length) { setTimeout(() => { if (!list.length) { holder.replaceChildren(); rows.clear(); } }, 460); return; }
    const old = rows; rows = new Map(l.map(x => { const o = old.get(x.id), n = row(x); return [x.id, o?.key === n.key ? Object.assign(o, { x }) : n]; })); holder.replaceChildren(...[...rows.values()].map(r => r.el)); tick();
  }
  function tick() { if (document.hidden || !rows.size) return; for (const { r, t, x } of rows.values()) if (!x.rang) { const v = left(x), s = show(v); if (t.textContent !== s) t.textContent = s; r.set(clamp(v / x.len, 0, 1)); } }
  setInterval(tick, 250); document.addEventListener('visibilitychange', tick);
  function on(m) { list = m.list; conf = m.conf; sounds = m.sounds || sounds; got++; paint(); }

  /* ---- hearing an alarm before you choose it ---- */
  async function hear(name) {
    if (glide.test) return; quiet(); const me = trying = {}; cx ||= new AudioContext(); await cx.resume(); const b = await glide.media(`a-${name.toLowerCase()}.wav`), a = await cx.decodeAudioData(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); if (trying !== me) return;
    const s = me.s = cx.createBufferSource(), g = cx.createGain(), c = cx.createDynamicsCompressor(); c.threshold.value = -6; c.ratio.value = 12; g.gain.value = (conf.loud / 100) ** 1.6 * 1.25; s.buffer = a; s.connect(g); g.connect(c); c.connect(cx.destination); s.start(0, 0, 2); s.onended = () => { if (trying === me) quiet(); };
  }
  function quiet() { const m = trying; trying = null; try { m?.s?.stop(); } catch { /* over already */ } if (m) cx?.suspend(); }

  /* ---- the card where you set one ---- */
  function setup(anchor = $('#addr'), o = {}) {
    let ms = o.ms || S.settings.timerLast || 10 * 6e4, at = o.at || ''; const two = n => String(n).padStart(2, '0');
    const go = () => { const v = at ? { at } : { ms }; if (!at && ms < 1000) return f[1].focus(); hidePop(); if (!at) { S.settings.timerLast = ms; save(); } op('add', { ...v, name: name.value }); };
    const enter = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); go(); } }, name = h('input.name', { placeholder: 'What’s it for? (optional)', value: o.name || '', maxLength: 80, 'aria-label': 'Name of the timer', onkeydown: enter });
    const read = () => { ms = Math.min(864e5, (+f[0].value * 3600 + +f[1].value * 60 + +f[2].value) * 1000); marks(); }, f = ['h', 'min', 's'].map((u, i) => h('input', { inputMode: 'numeric', maxLength: i ? 3 : 2, 'aria-label': ['Hours', 'Minutes', 'Seconds'][i], onfocus: pickAll, onclick: pickAll, onkeydown: enter, oninput: e => { e.target.value = e.target.value.replace(/\D/g, ''); read(); } }));
    const fill = () => { const s = Math.round(ms / 1000); f[0].value = Math.floor(s / 3600); f[1].value = two(Math.floor(s % 3600 / 60)); f[2].value = two(s % 60); marks(); }, chips = h('div.tch', {}, [1, 5, 10, 15, 30, 60].map(m => h('button', { 'data-m': m, onclick: () => { ms = m * 6e4; fill(); } }, m === 60 ? '1 h' : m + ' min'))), marks = () => $$('button', chips).forEach(b => b.classList.toggle('on', +b.dataset.m * 6e4 === ms));
    const dur = h('div', {}, h('div.tbig', {}, f[0], h('i', {}, ':'), f[1], h('i', {}, ':'), f[2]), chips), when = h('input.twhen', { type: 'time', value: at, 'aria-label': 'Time', oninput: e => { at = e.target.value; }, onkeydown: enter }), whenBox = h('div', { hidden: !at }, when); dur.hidden = !!at;
    const mode = seg(['Timer', 'Alarm'], at ? 'Alarm' : 'Timer', n => { const a = n === 'Alarm'; dur.hidden = a; whenBox.hidden = !a; if (a) { const d = new Date(Date.now() + 36e5); at = when.value ||= `${two(d.getHours())}:00`; when.focus(); } else at = ''; });
    const sn = h('input.fnum', { value: conf.snooze, inputMode: 'numeric', maxLength: 3, 'aria-label': 'Snooze minutes', onfocus: pickAll, onclick: pickAll, oninput: e => { e.target.value = e.target.value.replace(/\D/g, ''); if (+e.target.value) op('conf', { snooze: +e.target.value }); }, onblur: e => { e.target.value = conf.snooze; } });
    const vol = h('input.vol', { type: 'range', min: 10, max: 100, value: conf.loud, 'aria-label': 'How loud', oninput: e => { conf.loud = +e.target.value; e.target.style.setProperty('--v', (conf.loud - 10) / .9 + '%'); }, onchange: () => { op('conf', { loud: conf.loud }); hear(conf.sound); } }); vol.style.setProperty('--v', (conf.loud - 10) / .9 + '%');
    pop(anchor, mode, name, dur, whenBox, h('button.btn.pri.wide', { onclick: go }, 'Start'), h('div.line', {}, h('span', {}, 'Snooze'), h('span.tsn', {}, sn, 'min')), h('div.line', {}, h('span', {}, 'Sound'), seg(sounds, conf.sound, n => { op('conf', { sound: n }); hear(n); })), h('div.line', {}, h('span', {}, 'Loudness'), vol)); popEl.classList.add('tpop'); fill(); (at ? when : f[1]).focus();
  }
  // "10 min pizza", "1h 30m", "90 seconds", "at 4:30 pm soccer", "7:15"
  function parse(s) {
    let t = ' ' + String(s || '').trim() + ' ', ms = 0, at = ''; const take = re => { const m = t.match(re); if (m) t = t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length); return m; };
    const c = take(/\b(?:at|for)?\s*(\d{1,2}):(\d{2})\s*([ap])\.?m\b\.?/i) || take(/\b(?:at)\s+(\d{1,2})(?::(\d{2}))?\s*(?:([ap])\.?m\b\.?)?/i) || take(/(?<![\d:])(\d{1,2})()\s*([ap])\.?m\b\.?/i);
    if (c && +c[1] < 24 && +(c[2] || 0) < 60) { let hh = +c[1]; const p = (c[3] || '').toLowerCase(); if (p) hh = hh % 12 + (p === 'p' ? 12 : 0); else if (hh && hh < 12) { const d = new Date(), was = hh * 60 + +(c[2] || 0), nowM = d.getHours() * 60 + d.getMinutes(); if (was <= nowM && was + 720 > nowM) hh += 12; } at = `${String(hh).padStart(2, '0')}:${c[2] || '00'}`; } // without am or pm: the next one that comes
    else { let m = take(/(?<!\d)(\d{1,2}):(\d{2})(?::(\d{2}))?(?!\d)/); if (m) ms = m[3] ? (+m[1] * 3600 + +m[2] * 60 + +m[3]) * 1000 : (+m[1] * 60 + +m[2]) * 1000; for (const [re, k] of [[/(\d+(?:\.\d+)?|an?|half an?)\s*(?:hours?|hrs?|h)\b/i, 36e5], [/(\d+(?:\.\d+)?|a)\s*(?:minutes?|mins?|m)\b/i, 6e4], [/(\d+)\s*(?:seconds?|secs?|s)\b/i, 1000]]) if ((m = take(re))) ms += (/half/i.test(m[1]) ? .5 : /^an?$/i.test(m[1]) ? 1 : +m[1]) * k; if (!ms && (m = take(/(?<!\S)(\d{1,3})(?!\S)/))) ms = +m[1] * 6e4; }
    let name = t.replace(/\s+/g, ' ').trim(); for (let i = 0; i < 4; i++) name = name.replace(/^(?:set|start|and|an?|the|timer|alarm|for|to|called|named|in)\b\s*/i, '').replace(/\s*\b(?:timer|alarm|for|and|at|in)$/i, '').trim(); return { ...(at ? { at } : ms ? { ms } : {}), name };
  }
  const begin = o => { if (!o.ms && !o.at) return setup(undefined, o); return op('add', o); };
  const start = () => op('state').then(m => m && !got && on(m));
  return { setup, on, parse, begin, start, hear, op, get list() { return list; }, get conf() { return conf; }, show };
})();
