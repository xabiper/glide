'use strict';
/* Every sound is made here from scratch, so there are no audio files. A key is a short thump of noise plus a few tones that die away fast, a bit
   different every time, like a real board. Glide only ever knows that a key was pressed (and if it was space, enter or delete), never which one. */
const Sound = (() => {
  const RATE = 48000, TAU = Math.PI * 2, R = Math.random, bank = new Map(), played = []; let cx, out, idle, probe = null, waking = false, lastUI = 0, lastKey = 0;
  const KEYS_ = ['Off', 'Creamy', 'Thocky', 'Clicky', 'Typewriter', 'Bubbles'], UI = 'open close shatter burn hole search go tick on off mark done snap'.split(' ');

  /* ---- the ingredients ---- */
  const env = (t, soft, ms) => (1 - Math.exp(-t * 1000 / soft)) * Math.exp(-t * 1000 / ms);
  function tone(a, { at = 0, f, to = f, over = 60, amp, ms, soft = .5 }) { // a tone that dies away, sliding from f to `to`
    let ph = 0; for (let i = Math.round(at * RATE / 1000), n = 0; i < a.length; i++, n++) { const t = n / RATE; ph += TAU * (to + (f - to) * Math.exp(-t * 1000 / over)) / RATE; a[i] += Math.sin(ph) * env(t, soft, ms) * amp; }
  }
  function hiss(a, { at = 0, lo = 40, hi, to = hi, over = 60, amp, ms, soft = .2 }) { // noise between two pitches
    let x = 0, y = 0, z = 0; const kl = 1 - Math.exp(-TAU * lo / RATE); for (let i = Math.round(at * RATE / 1000), n = 0; i < a.length; i++, n++) { const t = n / RATE, k = 1 - Math.exp(-TAU * (to + (hi - to) * Math.exp(-t * 1000 / over)) / RATE); x += (R() * 2 - 1 - x) * k; y += (x - y) * k; z += (y - z) * kl; a[i] += (y - z) * env(t, soft, ms) * amp * Math.min(9, 1.2 / Math.sqrt(k)); }
  }
  const make = (ms, f) => { const a = new Float32Array(Math.round(RATE * ms / 1000)); f(a); for (let i = 0; i < 300; i++) a[a.length - 1 - i] *= i / 300; return a; };

  /* ---- keyboards: f is how low this key is, up is letting go of it ---- */
  const BOARD = {
    Creamy: (a, f, up) => up ? (hiss(a, { hi: 2300, lo: 300, amp: .13, ms: 3 }), tone(a, { f: 540 * f, amp: .1, ms: 8 }))
      : (hiss(a, { hi: 1500, lo: 110, amp: .42, ms: 5, soft: .5 }), tone(a, { f: 268 * f, to: 204 * f, over: 9, amp: .8, ms: 20, soft: .7 }), tone(a, { f: 418 * f, amp: .4, ms: 13 }), tone(a, { f: 835 * f, amp: .17, ms: 8 }), tone(a, { f: 1470 * f, amp: .05, ms: 5 }), hiss(a, { at: 9, hi: 1000, lo: 100, amp: .15, ms: 6 })),
    Thocky: (a, f, up) => up ? (hiss(a, { hi: 1400, lo: 200, amp: .13, ms: 4 }), tone(a, { f: 330 * f, amp: .12, ms: 10 }))
      : (hiss(a, { hi: 850, lo: 60, amp: .5, ms: 8, soft: .5 }), tone(a, { f: 172 * f, to: 126 * f, over: 10, amp: .95, ms: 32, soft: .8 }), tone(a, { f: 262 * f, amp: .45, ms: 20 }), tone(a, { f: 512 * f, amp: .16, ms: 11 }), hiss(a, { at: 12, hi: 700, lo: 60, amp: .16, ms: 9 })),
    Clicky: (a, f, up) => { const k = up ? .5 : 1; hiss(a, { hi: 8500, lo: 2300, amp: .34 * k, ms: 1.6 }); tone(a, { f: 3080 * f, amp: .17 * k, ms: 3 }); tone(a, { f: 4650 * f, amp: .07 * k, ms: 2.2 }); if (!up) { hiss(a, { at: 8, hi: 2700, lo: 150, amp: .3, ms: 5 }); tone(a, { at: 8, f: 335 * f, amp: .42, ms: 14 }); tone(a, { at: 8, f: 720 * f, amp: .16, ms: 9 }); } },
    Typewriter: (a, f, up) => { if (up) return hiss(a, { hi: 3000, lo: 600, amp: .1, ms: 5 }); hiss(a, { hi: 5600, lo: 500, amp: .5, ms: 4 }); tone(a, { f: 156 * f, amp: .55, ms: 24 }); tone(a, { f: 1240 * f, amp: .2, ms: 15 }); tone(a, { f: 2090 * f, amp: .12, ms: 11 }); tone(a, { f: 3310 * f, amp: .06, ms: 7 }); hiss(a, { at: 21, hi: 2300, lo: 300, amp: .13, ms: 8 }); },
    Bubbles: (a, f, up) => { if (!up) { tone(a, { f: 330 * f, to: 1050 * f, over: 46, amp: .5, ms: 26, soft: 2 }); tone(a, { f: 660 * f, to: 1900 * f, over: 40, amp: .08, ms: 16, soft: 2 }); } },
  };
  const LOW = { space: .74, enter: .84, back: .93, key: 1 };
  function board(name, k, up) {
    if (name === 'Typewriter' && k === 'enter' && !up) return make(900, a => { BOARD.Typewriter(a, .9); for (const [f, g] of [[2093, .16], [4210, .06], [6320, .02]]) tone(a, { at: 40, f, amp: g, ms: 230, soft: 1 }); });
    return make(name === 'Thocky' || k === 'space' ? 210 : 150, a => BOARD[name](a, LOW[k] * (.955 + R() * .09), up));
  }

  /* ---- Glide's own sounds ---- */
  const FX = {
    open: () => make(260, a => { tone(a, { f: 392, to: 760, over: 34, amp: .34, ms: 46, soft: 3 }); tone(a, { at: 38, f: 1175, amp: .07, ms: 60, soft: 2 }); hiss(a, { hi: 1700, lo: 300, amp: .05, ms: 26, soft: 6 }); }),
    close: () => make(220, a => { tone(a, { f: 640, to: 318, over: 34, amp: .32, ms: 42, soft: 3 }); hiss(a, { hi: 1100, lo: 200, amp: .06, ms: 22, soft: 4 }); }),
    shatter: () => make(1100, a => { hiss(a, { hi: 6400, lo: 1300, amp: .3, ms: 26 }); tone(a, { f: 205, amp: .3, ms: 34 }); for (let i = 0; i < 46; i++) { const at = 6 + R() ** 2 * 640, f = 1900 + R() * 5200; tone(a, { at, f, amp: .075 * (1 - at / 900) * (.4 + R()), ms: 16 + R() * 62, soft: .3 }); if (i % 3 === 0) tone(a, { at, f: f * 1.51, amp: .03, ms: 22, soft: .3 }); } }),
    burn: () => make(1200, a => { hiss(a, { hi: 420, to: 1500, over: 380, lo: 60, amp: .34, ms: 360, soft: 130 }); for (let i = 0; i < 38; i++) hiss(a, { at: 40 + R() * 900, hi: 2500 + R() * 4000, lo: 700, amp: .1 + R() * .2, ms: 1 + R() * 3 }); }),
    hole: () => make(1100, a => { tone(a, { f: 330, to: 38, over: 300, amp: .5, ms: 380, soft: 90 }); tone(a, { f: 498, to: 57, over: 290, amp: .16, ms: 330, soft: 90 }); hiss(a, { hi: 2300, to: 160, over: 240, lo: 60, amp: .18, ms: 330, soft: 120 }); }),
    search: () => make(560, a => { hiss(a, { hi: 520, to: 4300, over: 150, lo: 260, amp: .22, ms: 96, soft: 62 }); tone(a, { at: 96, f: 880, amp: .11, ms: 85, soft: 5 }); tone(a, { at: 156, f: 1318, amp: .1, ms: 120, soft: 5 }); }),
    go: () => make(360, a => { hiss(a, { hi: 460, to: 2500, over: 110, lo: 240, amp: .17, ms: 66, soft: 42 }); }),
    tick: () => make(70, a => { hiss(a, { hi: 2300, lo: 400, amp: .12, ms: 3 }); tone(a, { f: 880, to: 700, over: 8, amp: .1, ms: 9 }); }),
    on: () => make(170, a => { tone(a, { f: 520, amp: .17, ms: 26, soft: 1.5 }); tone(a, { at: 52, f: 784, amp: .17, ms: 40, soft: 1.5 }); }),
    off: () => make(170, a => { tone(a, { f: 700, amp: .16, ms: 26, soft: 1.5 }); tone(a, { at: 52, f: 466, amp: .16, ms: 40, soft: 1.5 }); }),
    mark: () => make(520, a => { for (const [at, f] of [[0, 784], [84, 1175]]) { tone(a, { at, f, amp: .18, ms: 120, soft: 2 }); tone(a, { at, f: f * 2.01, amp: .03, ms: 60, soft: 2 }); } }),
    done: () => make(1900, a => { [[0, 523.3], [130, 659.3], [260, 784], [420, 1046.5]].forEach(([at, f]) => { tone(a, { at, f, amp: .16, ms: 420, soft: 5 }); tone(a, { at, f: f * 2.003, amp: .035, ms: 220, soft: 5 }); tone(a, { at, f: f * 3.01, amp: .012, ms: 110, soft: 5 }); }); }),
    snap: () => make(240, a => { hiss(a, { hi: 5200, lo: 700, amp: .3, ms: 5 }); tone(a, { f: 620, amp: .1, ms: 9 }); hiss(a, { at: 74, hi: 3400, lo: 400, amp: .26, ms: 8 }); tone(a, { at: 74, f: 410, amp: .12, ms: 13 }); }),
  };

  /* ---- playing them ---- */
  function wake() {
    if (!cx) { cx = new AudioContext({ latencyHint: 'interactive', sampleRate: RATE }); const c = cx.createDynamicsCompressor(); c.threshold.value = -9; c.ratio.value = 5; c.attack.value = .001; c.release.value = .09; out = cx.createGain(); out.connect(c); c.connect(cx.destination); }
    clearTimeout(idle); idle = setTimeout(() => cx.suspend(), 45000); // asleep when nobody needs it
    if (cx.state === 'running') return true; if (waking) return false; waking = true; cx.resume().finally(() => { waking = false; }); return true; // while it wakes up, only the first sound counts, or they would all play at once
  }
  const pick = (key, n, f) => { let l = bank.get(key); if (!l) bank.set(key, l = []); if (l.length < n) { l.push(f()); return l.at(-1); } let i = Math.floor(R() * n); if (i === l.last) i = (i + 1) % n; l.last = i; return l[i]; };
  function play(a, { gain = 1, rate = 1, pan = 0 } = {}) {
    if (glide.test && !probe || !wake()) return; const b = a.b ||= (() => { const b = cx.createBuffer(1, a.length, RATE); b.copyToChannel(a, 0); return b; })(), s = cx.createBufferSource(), g = cx.createGain(), v = S.settings.soundVol ?? .6; s.buffer = b; s.playbackRate.value = rate; g.gain.setValueAtTime(gain * v * v * 1.7, 0); s.connect(g); if (probe) g.connect(probe(cx)); let n = g; if (pan) { n = cx.createStereoPanner(); n.pan.value = pan; g.connect(n); } n.connect(out); s.start();
  }
  function ui(name, force) {
    if (!S || !booted || !force && !S.settings.sounds || !FX[name]) return; const now = performance.now(); if (!force && now - lastUI < 90) return; lastUI = now; played.push(name); if (played.length > 60) played.shift(); play(pick('ui:' + name, 1, FX[name]), { gain: 1.25 * ({ go: 3.4, search: 1.5, tick: .8 }[name] || 1), rate: .97 + R() * .06 });
  }
  function key(k = 'key', up = false, name = S?.settings.keys) {
    if (!BOARD[name]) return; const now = performance.now(); if (!up && now - lastKey < 12) return; if (!up) lastKey = now; if (up && name === 'Bubbles') return;
    if (!up) { played.push('key:' + k); if (played.length > 60) played.shift(); } play(pick(`${name}:${k}:${up ? 1 : 0}`, k === 'key' ? 9 : name === 'Typewriter' && k === 'enter' ? 1 : 4, () => board(name, k, up)), { gain: up ? .5 : .82 + R() * .22, rate: .985 + R() * .03, pan: k === 'key' ? (R() - .5) * .34 : 0 });
  }
  const kind = e => e.key === 'Enter' ? 'enter' : e.code === 'Space' ? 'space' : e.key === 'Backspace' ? 'back' : e.key?.length === 1 ? 'key' : null;
  const typing = e => { const t = e.target; return t.isContentEditable || t.tagName === 'TEXTAREA' || t.tagName === 'INPUT' && !/^(range|checkbox|radio|button|file|color)$/.test(t.type); };
  for (const n of ['keydown', 'keyup']) addEventListener(n, e => { if (e.repeat || e.metaKey || e.ctrlKey || !e.isTrusted || !typing(e)) return; const k = kind(e); if (k) key(k, n === 'keyup'); }, true);
  // A few keys in a row, to hear a board when you pick it.
  function demo(name) { const l = ['key', 'key', 'key', 'space', 'key', 'key', 'enter']; let at = 0; l.forEach(k => { const t = at; setTimeout(() => { lastKey = 0; key(k, false, name); setTimeout(() => key(k, true, name), 62); }, t); at += 88 + R() * 58; }); }

  /* ---- the settings page ---- */
  const setKeys = n => { S.settings.keys = n; pushSettings(); save(); if (n !== 'Off') demo(n); };
  function panel(line, sw) {
    const vol = h('input.vol', { type: 'range', min: 0, max: 100, value: Math.round((S.settings.soundVol ?? .6) * 100), 'aria-label': 'Volume', oninput: e => { S.settings.soundVol = e.target.value / 100; fillVol(); save(); }, onchange: () => S.settings.keys !== 'Off' ? key('key') : ui('open', true) }), fillVol = () => vol.style.setProperty('--v', vol.value + '%'); fillVol();
    const boards = h('div.boards', {}, KEYS_.map(n => h('button', { className: S.settings.keys === n ? 'on' : '', onclick: e => { setKeys(n); $$('.boards .on').forEach(x => x.classList.remove('on')); e.currentTarget.classList.add('on'); $('.trykeys')?.focus(); } }, h('i.cap', { style: { '--k': { Off: 'var(--fill2)', Creamy: '#f3e3c7', Thocky: '#5b6b7d', Clicky: '#4a90d9', Typewriter: '#2f2b28', Bubbles: '#8fd3e8' }[n] } }), n)));
    return [line('Tab and search sounds', 'Opening, closing and switching tabs, searching, bookmarks', sw('sounds')), h('div.line.tall', {}, h('span', {}, 'Keyboard', h('small', {}, 'Plays when you type, on every page')), boards, h('input.trykeys', { type: 'text', placeholder: 'Try it here', 'aria-label': 'Try the keyboard sound', spellcheck: false })), line('Volume', null, vol)];
  }
  // the long ones take a moment to make, so they are made while nothing is happening
  function warm() { for (const n of ['shatter', 'burn', 'hole', 'done']) requestIdleCallback(() => bank.has('ui:' + n) || pick('ui:' + n, 1, FX[n]), { timeout: 20000 }); }
  function hint() { if (S.soundHint || PRIVATE || glide.test) return; S.soundHint = true; save(); setTimeout(() => toast('Glide has keyboard sounds now', { ic: 'keyboard', ms: 14000, action: ['Try creamy', () => { setKeys('Creamy'); setTimeout(() => toast('Creamy is on. Change it in Settings > Sound', { ic: 'keyboard', ms: 5000 }), 900); }] }), 5000); }
  return { set probe(f) { probe = f; }, ui, key, demo, setKeys, panel, hint, warm, names: KEYS_, played, make: (n, k, up) => FX[n] ? FX[n]() : board(n, k || 'key', up), all: UI };
})();
