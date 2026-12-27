'use strict';
// Dot's face and speech bubble. src/dot.js decides what it does; this only shows it and passes on clicks and typing.
const $ = s => document.querySelector(s), B = document.body, me = $('#dot'), bub = $('#bub'), say = $('#say'), step = $('#step'), you = $('#you'), more = $('#more'), yn = $('#yn'), form = $('#type'), inp = $('#type input'), eyes = $('.eyes'), face = $('.face'), lean = $('.lean'), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
let mood = 'idle', want = '', shown = 0, typing = null, over = false, asked = 0, bye = null, done = true, aloud = false, youTill = 0, dozing = null, mouse = { x: 0, y: 200 }, keyHint = '';

/* ---- eyes ---- */
function gaze(x, y) { const d = Math.hypot(x, y) || 1, k = Math.min(1, d / 260), ex = x / d * 4.6 * k, ey = y / d * 5.6 * k; eyes.style.setProperty('--ex', ex.toFixed(1) + 'px'); eyes.style.setProperty('--ey', ey.toFixed(1) + 'px'); face.style.transform = `translate(${(x / d * 2.6 * k).toFixed(1)}px,${(y / d * 2 * k).toFixed(1)}px)`; }
(function blink() { setTimeout(() => { if (!/sleep|happy/.test(mood) && !document.hidden) { me.classList.add('blink'); setTimeout(() => { me.classList.remove('blink'); if (Math.random() < .2) setTimeout(() => { me.classList.add('blink'); setTimeout(() => me.classList.remove('blink'), 110); }, 150); }, 110); } blink(); }, 2400 + Math.random() * 4200); })();
function feel(m) { mood = m; B.dataset.m = m; clearTimeout(dozing); if (m === 'idle') dozing = setTimeout(() => mood === 'idle' && !over && feel('sleep'), 9e4); if (m === 'happy') setTimeout(() => mood === 'happy' && feel('idle'), 2600); if (m === 'oops') setTimeout(() => mood === 'oops' && feel('idle'), 6000); if (m !== 'listen') B.style.setProperty('--lv', 0); }

/* ---- the bubble ---- */
const busy = () => !say.hidden || !step.hidden || !you.hidden || !yn.hidden || !form.hidden;
function fit() { const on = busy(); clearTimeout(bye); if (on) { bub.classList.remove('bye'); if (bub.hidden) bub.hidden = false; } else if (!bub.hidden) { bub.classList.add('bye'); setTimeout(() => { if (!busy()) { bub.hidden = true; bub.classList.remove('bye'); point(null); } }, 180); } }
function leave() { clearTimeout(bye); bye = setTimeout(() => { if (over || aloud || !form.hidden && inp.value) return leave(); if (!yn.hidden || !done) return; say.hidden = you.hidden = more.hidden = step.hidden = true; want = ''; shown = 0; if (!form.hidden) closeType(); fit(); }, 2600 + want.length * 58); }
function talk() { // writes itself out like speech, with the mouth going
  if (typing) return; typing = setInterval(() => {
    if (shown >= want.length) { clearInterval(typing); typing = null; if (!aloud) me.classList.remove('flap'); if (done) { if (mood === 'talk') feel('idle'); leave(); } return; }
    const behind = want.length - shown; shown = Math.min(want.length, shown + (behind > 160 ? 5 : behind > 60 ? 3 : 1)); say.textContent = want.slice(0, shown); say.scrollTop = 1e5; const c = want[shown - 1]; if (aloud) return; if (/\s|[.,!?]/.test(c)) me.classList.remove('flap'); else if (shown % 4 < 2) me.classList.add('flap'); else me.classList.remove('flap');
  }, 24);
}
function speak(t, end) { if (!t.startsWith(want.slice(0, shown))) { shown = 0; say.textContent = ''; } want = t; done = !!end; if (!t && Date.now() < youTill && !end) return; if (!t) { say.hidden = true; if (end) { step.hidden = you.hidden = true; fit(); } return; } step.hidden = true; if (Date.now() >= youTill) you.hidden = true; say.hidden = false; fit(); talk(); }
function doing(t) { step.hidden = !t; $('#step span').textContent = t; if (t) { if (Date.now() >= youTill) you.hidden = true; say.hidden = more.hidden = true; want = ''; shown = 0; say.textContent = ''; } fit(); }
function openType() { form.hidden = false; fit(); dot.send({ k: 'typing', on: true }); setTimeout(() => inp.focus(), 60); }
function closeType() { if (form.hidden) return; form.hidden = true; inp.value = ''; dot.send({ k: 'typing', on: false }); fit(); }
form.onsubmit = e => { e.preventDefault(); const t = inp.value.trim(); if (!t) return; closeType(); dot.send({ k: 'text', text: t }); }; inp.onkeydown = e => { if (e.key === 'Escape') closeType(); };
$('#yes').onclick = () => dot.send({ k: 'answer', id: asked, ok: true }); $('#no').onclick = () => dot.send({ k: 'answer', id: asked, ok: false }); $('#keys').onclick = () => form.hidden ? openType() : closeType(); $('#gear').onclick = () => dot.send({ k: 'settings' }); $('#mic').onclick = () => dot.send({ k: 'mute' });

/* ---- the mouse: clicks go through everywhere except on Dot itself ---- */
function point(t) { const on = !!t?.closest?.('#dot,#bub,#mic,.near #keys,.near #gear'); if (on !== over) { over = on; dot.send({ k: 'over', on }); } clearTimeout(point.t); if (on) B.classList.add('near'); else point.t = setTimeout(() => B.classList.remove('near'), 350); }
addEventListener('mousemove', e => point(document.elementFromPoint(e.clientX, e.clientY))); document.addEventListener('mouseleave', () => point(null));
let grab = null; me.onpointerdown = e => { if (e.button) return; grab = { x: e.screenX, y: e.screenY, far: 0 }; me.setPointerCapture(e.pointerId); };
me.onpointermove = e => { if (!grab) return; const dx = e.screenX - grab.x, dy = e.screenY - grab.y; grab.far += Math.hypot(dx, dy); if (grab.far < 6) return; grab.x = e.screenX; grab.y = e.screenY; dot.send({ k: 'drag', dx, dy }); lean.style.transform = `rotate(${clamp(dx * 2.5, -22, 22)}deg) scale(1.04,.97)`; };
me.onpointerup = () => { if (!grab) return; const g = grab; grab = null; lean.style.transform = ''; if (g.far >= 6) return dot.send({ k: 'dropped' }); if (mood === 'sleep') feel('idle'); dot.send({ k: 'tap' }); }; me.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); dot.send({ k: 'tap' }); } };

/* ---- what it looks like (dot-looks.js) ---- */
function look(k, now) { if (!DotLooks.L[k] || B.dataset.l === k) return; const l = DotLooks.L[k]; B.dataset.l = k; DotLooks.wear(document.documentElement, k); $('.skin').innerHTML = k === 'dot' ? '' : DotLooks.skin(k); $('.trim').innerHTML = l.face || ''; if (now) { me.classList.remove('turn'); void me.offsetWidth; me.classList.add('turn'); setTimeout(() => me.classList.remove('turn'), 750); feel('happy'); } } look('dot');

/* ---- what Glide says ---- */
const ON = {
  look: m => look(m.v, m.now),
  hello: m => { keyHint = m.key; feel('happy'); speak(`Hi${m.name ? ' ' + m.name : ''}! ${m.muted ? 'I’m muted. Click the little microphone so I can hear you, or click me and' : m.ears === 'word' ? 'Say “Dot” and' : m.ears === 'always' ? 'Just' : 'Click me and'} tell me what to do.`, true); },
  ears: m => { const b = $('#mic'), off = m.mode === 'click'; if (off) delete B.dataset.hear; b.hidden = off; b.classList.toggle('muted', !!m.muted); b.title = m.muted ? 'Muted. Click to listen again' : m.mode === 'job' ? 'Listening while I work. Click to close the microphone' : 'Listening. Click to mute'; b.setAttribute('aria-label', b.title); }, hint: m => { if (yn.hidden) return; $('#hint').textContent = m.text; $('#hint').hidden = false; },
  mood: m => { if (m.v === 'idle' && (typing || mood === 'happy')) return; feel(m.v); }, eyes: m => { mouse = m; if (mood === 'sleep') feel('idle'); else if (mood === 'idle') { clearTimeout(dozing); dozing = setTimeout(() => mood === 'idle' && feel('sleep'), 9e4); } gaze(m.x, m.y); }, level: m => B.style.setProperty('--lv', clamp(Math.sqrt(m.v) * 2.6, 0, 1).toFixed(2)),
  voice: m => { aloud = m.on; if (!m.on) { me.classList.remove('flap'); me.style.removeProperty('--mv'); if (done && !typing) leave(); } }, mouth: m => { if (!aloud) return; me.classList.toggle('flap', m.v > .1); me.style.setProperty('--mv', (.55 + Math.min(1, m.v) * .75).toFixed(2)); },
  ear: m => { if (m.on) { say.hidden = more.hidden = you.hidden = true; want = ''; shown = 0; doing('Listening…'); } else if ($('#step span').textContent === 'Listening…') doing(''); },
  perk: m => { if (m.on) B.dataset.hear = '1'; else delete B.dataset.hear; },
  // they said something in the middle of a job: a nod, and their words for a moment above what it is doing
  also: m => { if (!yn.hidden) return; you.textContent = `“${m.text}”`; you.classList.remove('sound'); you.hidden = false; youTill = Date.now() + 3400; setTimeout(() => { if (Date.now() >= youTill && (!step.hidden || !say.hidden)) { you.hidden = true; fit(); } }, 3450); me.classList.remove('nod'); void me.offsetWidth; me.classList.add('nod'); setTimeout(() => me.classList.remove('nod'), 620); fit(); },
  heard: m => { youTill = 0; closeType(); say.hidden = more.hidden = step.hidden = true; want = ''; shown = 0; done = false; you.textContent = m.sound ? m.text.replace(/\*/g, '') : `“${m.text}”`; you.classList.toggle('sound', !!m.sound); you.hidden = false; fit(); }, step: m => { if (yn.hidden) doing(m.text || (mood === 'listen' ? 'Listening…' : '')); }, theirs: m => doing(m.on ? 'Your turn. I’ll go on when you stop' : 'Carrying on'),
  say: m => { more.hidden = true; speak(m.text, m.end); if (m.type) openType(); }, tap: () => { me.classList.remove('poke'); void me.offsetWidth; me.classList.add('poke'); },
  ask: m => { asked = m.id; done = false; clearInterval(typing); typing = null; step.hidden = you.hidden = true; want = m.title; shown = want.length; say.textContent = m.title; say.hidden = false; more.textContent = m.detail; more.hidden = !m.detail; $('#yes').textContent = m.yes; yn.hidden = false; fit(); }, asked: m => { if (m.id !== asked) return; yn.hidden = more.hidden = say.hidden = $('#hint').hidden = true; want = ''; shown = 0; fit(); },
  fly: m => { const d = Math.hypot(m.dx, m.dy) || 1; lean.animate([{ transform: 'none' }, { transform: `rotate(${clamp(m.dx / d * 24, -24, 24)}deg) scale(.92,1.1)`, offset: .35 }, { transform: `rotate(${clamp(m.dx / d * -9, -9, 9)}deg) scale(1.08,.93)`, offset: .92 }, { transform: 'none' }], { duration: m.ms + 160, easing: 'ease-in-out' }); gaze(m.dx, m.dy); },
};
dot.on(m => ON[m.k]?.(m)); feel('idle');
