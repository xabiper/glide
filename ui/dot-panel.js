// Dot's own settings, in a small window next to it. src/dot.js checks and saves everything; this only shows it.
'use strict';
if (location.hash === '#pepper') document.documentElement.classList.add('pepper');
const I = {
  safe: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" /> <path d="m9 12 2 2 4-4" />',
  medium: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />',
  full: '<path d="M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z" />',
  custom: '<path d="M10 5H3" /> <path d="M12 19H3" /> <path d="M14 3v4" /> <path d="M16 17v4" /> <path d="M21 12h-9" /> <path d="M21 19h-5" /> <path d="M21 5h-7" /> <path d="M8 10v4" /> <path d="M8 12H3" />',
  rules: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" /> <path d="M9 9.5a3 2.5 0 0 1 6 0c0 2-2 2-3 3.5" /> <path d="M12 17h.01" />',
  ears: '<path d="M6 8.5a6.5 6.5 0 1 1 13 0c0 6-6 6-6 10a3.5 3.5 0 1 1-7 0" /> <path d="M15 8.5a2.5 2.5 0 0 0-5 0v1a2 2 0 1 1 0 4" />',
  voice: '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z" /> <path d="M16 9a5 5 0 0 1 0 6" /> <path d="M19.364 18.364a9 9 0 0 0 0-12.728" />',
  look: '<path d="M15 10V9" /> <path d="M16.472 15a6 6 0 0 1-8.943 0" /> <path d="M9 10V9" /> <circle cx="12" cy="12" r="10" />',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2" /> <path d="M7 11V7a5 5 0 0 1 10 0v4" />',
  x: '<path d="M18 6 6 18" /> <path d="m6 6 12 12" />',
  check: '<path d="M20 6 9 17l-5-5" />',
};
const $ = s => document.querySelector(s), body = $('main'); let S = null, tab = 'rules', win = false, poll = null, n = 0;
const h = (t, p = {}, ...kids) => { const [tag, ...c] = t.split('.'), e = document.createElement(tag); e.className = c.join(' '); for (const [k, v] of Object.entries(p)) k.startsWith('on') ? e[k] = v : v === true ? e.setAttribute(k, '') : v !== false && v != null && e.setAttribute(k, v); e.append(...kids.flat().filter(x => x || x === 0)); return e; };
const icon = k => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = I[k]; return s; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
async function act(op, a, now) { if (now) { S = { ...S, ...now }; paint(); } const me = ++n, r = await dot.op(op, a).catch(() => null); if (me === n) took(r || await dot.op('info').catch(() => null)); }
function took(i) { if (!i || same(i, S)) return watch(); S = i; if (!S.on) return dot.op('close'); paint(); watch(); }
function watch() { clearTimeout(poll); poll = setTimeout(async () => { const me = n, i = await dot.op('info').catch(() => null); if (me === n) took(i); else watch(); }, S?.sharp?.at != null || S?.speech?.at != null ? 500 : 2000); }
const row = (name, why, ...end) => h('div.row', {}, h('p', {}, name, why && h('small', {}, why)), ...end), sw = (on, name, f, off) => h('button.sw' + (on ? '.on' : ''), { role: 'switch', 'aria-checked': String(!!on), 'aria-label': name, disabled: !!off, onclick: f });
const seg = (o, cur, name, f) => h('div.seg', { role: 'group', 'aria-label': name }, Object.entries(o).map(([k, t]) => h('button' + (k === String(cur) ? '.on' : ''), { 'aria-pressed': String(k === String(cur)), onclick: () => f(k) }, t)));
const mb = b => b > 1e9 ? (b / 1e9).toFixed(1) + ' GB' : Math.round(b / 1e6) + ' MB', get = (p, f) => p.at != null ? h('span.get', { role: 'progressbar', 'aria-valuenow': Math.round(p.at * 100) }, h('i', { style: `width:${(p.at * 100).toFixed(1)}%` }), h('b', {}, Math.round(p.at * 100) + '%')) : h('button.btn.pri', { onclick: f }, 'Get it, ' + mb(p.size));

const MODES = { safe: ['Safe', 'Asks before every app and every step that matters'], medium: ['Medium', 'Asks before it sends, deletes or closes, and before an app you didn’t mention'], full: ['Full', 'Just does it. For when you trust it and keep an eye on it'], custom: ['Custom', 'You pick what it asks about'] };
const ASKS = { apps: ['Use an app you didn’t mention', ''], send: ['Send, post or share', ''], delete: ['Delete or replace', ''], close: ['Close apps and tabs', ''], change: ['Other changes', 'Like saving over something or signing up'] };
const PAGE = {
  rules: () => [
    h('div.modes', { role: 'radiogroup', 'aria-label': 'How much Dot asks' }, Object.entries(MODES).map(([k, [name, why]]) => h('button.mode.' + k + (S.mode === k ? '.on' : ''), { role: 'radio', 'aria-checked': String(S.mode === k), onclick: () => act('mode', k, { mode: k }) }, h('i', {}, icon(k)), h('span', {}, name, h('small', {}, why)), h('em', {}, icon('check'))))),
    S.mode === 'custom' && h('section', {}, h('h2', {}, 'Ask me before you…'), Object.entries(ASKS).map(([k, [name, why]]) => row(name, why, sw(S.custom[k], name, () => act('custom', { what: k, on: !S.custom[k] }, { custom: { ...S.custom, [k]: !S.custom[k] } }))))),
    S.mode === 'full' && h('p.note.warn', {}, 'In Full, words on a website could trick Dot into doing something you didn’t want. Watch what it does, and click it to stop.'),
    h('p.note.lock', {}, icon('lock'), h('span', {}, 'Always asks about money, erasing for good and giving access. Never touches passwords, ' + (win ? 'Family Safety' : 'Screen Time') + ' or system settings.')),
    row('Speed', S.pace === 'careful' ? 'Thinks longer before each step' : 'Quick steps, less thinking', seg({ fast: 'Fast', careful: 'Careful' }, S.pace, 'Speed', k => act('pace', k, { pace: k }))),
  ],
  ears: () => [
    S.mic && S.muted && row('Dot is muted', 'It can’t hear you until you turn the microphone back on', h('button.btn.pri', { onclick: () => act('mute', false, { muted: false }) }, 'Unmute')),
    h('div.big', {}, h('h2', {}, 'When does it listen?'), seg({ click: 'On click', word: 'When I say Dot', always: 'Always' }, S.ears, 'When it listens', k => act('ears', k, { ears: k, muted: false })), h('p.note', {}, { click: S.along ? 'The microphone goes on after you click Dot, and off again when it’s done.' : 'The microphone is only on after you click Dot.', word: 'The microphone stays on. Dot only answers when you say its name.', always: 'The microphone stays on and Dot reacts to everything it hears near it.' }[S.ears])),
    S.ears === 'click' ? row('Keep listening while it works', 'So you can add something or correct it. Say “wait” to pause it and “stop” to stop', sw(S.along, 'Keep listening while it works', () => act('along', !S.along, { along: !S.along }))) : h('p.note', {}, S.ears === 'word' ? 'While it works you can say “Dot, …” to add something or correct it.' : 'You can add something or correct it while it works.'),
    S.sharp && row('Sharper hearing', S.sharp.sorry || (S.sharp.old ? 'There is a new one that makes half the mistakes and is much faster' : S.sharp.have ? 'On. Gets fast and mumbled talking right much more often' : 'Makes about half the mistakes, also when you talk fast or mumble. Hears a groan or a laugh too'), S.sharp.at != null || !S.sharp.have || S.sharp.old ? get(S.sharp, () => act('sharp', true)) : h('button.btn', { onclick: () => act('sharp', false) }, 'Delete')),
    !S.mic && row('Microphone', 'Dot isn’t allowed to hear you yet', h('button.btn.pri', { onclick: () => act('allow', 'mic') }, 'Allow…')),
    h('p.note', {}, 'Your voice is turned into text on this computer. Only the text goes to Claude or Codex.'),
  ],
  voice: () => { const v = S.speech; if (!v.have || v.at != null) return [row('Voice', v.sorry || 'Ten voices, five female and five male, that Dot can answer with', get(v, () => act('voice', 'get')))]; const L = { .55: 'Soft', 1: 'Normal', 1.4: 'Loud' }, set = k => act('voice', k, { speech: { ...v, voice: k } }), g = (l, name) => [h('h2', {}, name), h('div.voices', { role: 'group', 'aria-label': name }, Object.entries(v.voices).filter(([k]) => k[0] === l).map(([k, [nm, how]]) => h('button.v' + (v.voice === k ? '.on' : ''), { 'aria-pressed': String(v.voice === k), onclick: () => set(k) }, nm, h('small', {}, how))))]; return [
    row('Talk out loud', v.voice === 'off' ? 'Off. Dot answers in text' : 'Made by your computer, not a real person', sw(v.voice !== 'off', 'Talk out loud', () => set(v.voice === 'off' ? 'F1' : 'off'))), v.voice !== 'off' && row('Volume', '', seg(L, Object.keys(L).find(k => +k === v.loud) || 1, 'Volume', k => act('loud', +k, { speech: { ...v, loud: +k } }))), ...g('F', 'Female'), ...g('M', 'Male')]; },
  look: () => [h('div.looks', { role: 'group', 'aria-label': 'Looks like' }, Object.entries(DotLooks.names).map(([k, name]) => h('button.l' + (S.look === k ? '.on' : ''), { 'aria-pressed': String(S.look === k), onclick: () => act('look', k, { look: k }) }, DotLooks.pic(k), name))), row('Where it sits', 'Drag Dot anywhere you like', h('button.btn', { onclick: () => dot.op('home').then(() => dot.op('close')) }, 'Back to the top'))],
};
const TABS = { rules: ['rules', 'Rules'], ears: ['ears', 'Hearing'], voice: ['voice', 'Voice'], look: ['look', 'Look'] };
function paint(fresh) {
  const at = body.scrollTop, had = document.activeElement?.getAttribute?.('aria-label') || document.activeElement?.textContent; $('nav').replaceChildren(...Object.entries(TABS).map(([k, [i, t]]) => h('button' + (tab === k ? '.on' : ''), { role: 'tab', 'aria-selected': String(tab === k), onclick: () => { if (tab !== k) { tab = k; paint(true); } } }, icon(i), t)));
  body.replaceChildren(...PAGE[tab]().filter(Boolean)); body.scrollTop = fresh ? 0 : at; body.classList.toggle('fresh', !!fresh); if (!fresh && had) [...document.querySelectorAll('button')].find(b => (b.getAttribute('aria-label') || b.textContent) === had)?.focus({ preventScroll: true });
}
$('#glide').onclick = () => dot.op('glide'); $('#off').onclick = () => act('turn', false); $('#x').onclick = () => dot.op('close'); $('#x').append(icon('x')); addEventListener('keydown', e => { if (e.key === 'Escape') dot.op('close'); });
async function open_(o) { win = o.win; document.body.classList.add(o.right ? 'right' : 'left'); document.body.style.setProperty('--tip', Math.max(22, Math.min(470, o.tip)) + 'px'); S = await dot.op('info'); paint(true); watch(); }
