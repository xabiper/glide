'use strict';
/* Real recordings (who made them: ui/media/CREDITS.txt). A keyboard is one file with a press and a release for every single key, so A never sounds
   like S. Which key it was is only used to pick the sound, and never in password boxes. */
const Sound = (() => {
  const R = Math.random, files = new Map(), played = []; let cx, out, idle, strokes = null, probe = null, waking = false, lastUI = 0, lastKey = 0;
  const KEYS_ = ['Off', 'Old school', 'Creamy', 'Thocky', 'Clicky', 'Tactile', 'Smooth', 'Typewriter', 'Bubbles'], UI = 'open close shatter burn hole search go tick on off mark done snap'.split(' ');

  /* ---- playing them ---- */
  function context() {
    if (!cx) { cx = new AudioContext({ latencyHint: 'interactive', sampleRate: 44100 }); const c = cx.createDynamicsCompressor(); c.threshold.value = -9; c.ratio.value = 5; c.attack.value = .001; c.release.value = .09; out = cx.createGain(); out.connect(c); c.connect(cx.destination); }
  }
  function wake() {
    context();
    clearTimeout(idle); idle = setTimeout(() => cx.suspend(), 45000); // asleep when nobody needs it
    if (cx.state === 'running') return true; if (waking) return false; waking = true; cx.resume().finally(() => { waking = false; }); return true; // while it wakes up, only the first sound counts, or they would all play at once
  }
  const get = n => { let p = files.get(n); if (!p) { files.set(n, p = glide.media(n + (n[0] === 'k' ? '.flac' : '.wav')).then(b => { context(); return cx.decodeAudioData(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); }).then(b => p.now = b)); p.catch(e => { files.delete(n); console.error('sound', n, e.message); }); } return p; };
  const map = async () => strokes ||= JSON.parse(new TextDecoder().decode(await glide.media('keys.json')));
  // plays a file, or one stroke out of it. If it still has to load, it only plays when that was quick enough to belong to what you did.
  function play(name, { gain = 1, rate = 1, pan = 0, part } = {}) {
    if (glide.test && !probe) return; const p = get(name), asked = performance.now(); if (p.now) start(p.now); else p.then(b => performance.now() - asked < 220 && start(b)).catch(() => {});
    function start(b) {
      if (!wake()) return; const s = cx.createBufferSource(), g = cx.createGain(), v = S.settings.soundVol ?? .6; s.buffer = b; s.playbackRate.value = rate; g.gain.setValueAtTime(gain * v * v * 2.8, 0); s.connect(g); if (probe) g.connect(probe(cx));
      let n = g; if (pan) { n = cx.createStereoPanner(); n.pan.value = pan; g.connect(n); } n.connect(out); part ? s.start(0, part[0] / 44100, part[1] / 44100) : s.start();
    }
  }
  function ui(name, force) {
    if (!S || !booted || !force && !S.settings.sounds || !UI.includes(name)) return; const now = performance.now(); if (!force && now - lastUI < 90) return; lastUI = now; played.push(name); if (played.length > 60) played.shift(); play('s-' + name, { rate: /mark|done/.test(name) ? 1 : .97 + R() * .06 });
  }
  // where each key sits, so the left of the board plays a little to the left. Also the list of keys that have a sound.
  const ROWS = ['Backquote Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Digit7 Digit8 Digit9 Digit0 Minus Equal Backspace', 'Tab KeyQ KeyW KeyE KeyR KeyT KeyY KeyU KeyI KeyO KeyP BracketLeft BracketRight Backslash', 'CapsLock KeyA KeyS KeyD KeyF KeyG KeyH KeyJ KeyK KeyL Semicolon Quote Enter', 'ShiftLeft KeyZ KeyX KeyC KeyV KeyB KeyN KeyM Comma Period Slash ShiftRight'].map(r => r.split(' ')), PAN = {}; ROWS.forEach(r => r.forEach((c, i) => { PAN[c] = (i / (r.length - 1) - .5) * .4; }));
  const LETTERS = ROWS.flat().filter(c => /^Key/.test(c)), SAME = { NumpadEnter: 'Enter', NumpadAdd: 'Equal', NumpadSubtract: 'Minus', NumpadDecimal: 'Period', NumpadDivide: 'Slash', NumpadMultiply: 'Digit8', Delete: 'Backspace', IntlBackslash: 'Backquote' }, file = n => 'k-' + n.toLowerCase().replace(' ', ''), any = () => LETTERS[Math.floor(R() * LETTERS.length)];
  // code is the key on the board, like KeyA. Without one (password boxes) it is just some key.
  function key(code = '', up = false, name = S?.settings.keys) {
    if (!name || name === 'Off' || !KEYS_.includes(name)) return; const now = performance.now(); if (!up) { if (now - lastKey < 8) return; lastKey = now; played.push('key'); if (played.length > 60) played.shift(); } if (glide.test && !probe) return;
    const f = file(name), m = strokes?.[f.slice(2)]; if (!m) { map().catch(() => {}); get(f); return; } let c = SAME[code] || code.replace('Numpad', 'Digit'); if (!m[c]) c = any(); const [a, b, x, y] = m[c]; if (up && !y) return;
    play(f, { part: up ? [x, y] : [a, b], gain: .94 + R() * .12, rate: .992 + R() * .016, pan: PAN[c] || 0 });
  }
  const typing = e => { const t = e.target; return t.type === 'password' ? 2 : t.isContentEditable || t.tagName === 'TEXTAREA' || t.tagName === 'INPUT' && !/^(range|checkbox|radio|button|file|color)$/.test(t.type); }, HAS = /^(Key|Digit|Numpad|Arrow|Shift)|^(Space|Enter|Backspace|Tab|CapsLock|Delete)$/;
  for (const n of ['keydown', 'keyup']) addEventListener(n, e => { if (e.repeat || e.metaKey || e.ctrlKey || !e.isTrusted || !HAS.test(e.code) && e.key?.length !== 1) return; const t = typing(e); if (t) key(t === 2 ? '' : e.code, n === 'keyup'); }, true);
  // A few keys in a row, to hear a board when you pick it.
  async function demo(name) { const l = [...'GLIDE'].map(c => 'Key' + c).concat('Space', 'KeyO', 'KeyK', 'Enter'); await Promise.all([map(), get(file(name))]).catch(() => {}); let at = 0; for (const k of l) { setTimeout(() => { if (S.settings.keys !== name) return; lastKey = 0; key(k, false, name); setTimeout(() => key(k, true, name), 70 + R() * 30); }, at); at += 100 + R() * 70; } }

  /* ---- the settings page ---- */
  const setKeys = n => { S.settings.keys = n; pushSettings(); save(); if (n !== 'Off') demo(n); };
  function panel(line, sw) {
    const vol = h('input.vol', { type: 'range', min: 0, max: 100, value: Math.round((S.settings.soundVol ?? .6) * 100), 'aria-label': 'Volume', oninput: e => { S.settings.soundVol = e.target.value / 100; fillVol(); save(); }, onchange: () => S.settings.keys !== 'Off' ? key('KeyG') : ui('open', true) }), fillVol = () => vol.style.setProperty('--v', vol.value + '%'); fillVol();
    const boards = h('div.boards', {}, KEYS_.map(n => h('button', { className: S.settings.keys === n ? 'on' : '', onclick: e => { setKeys(n); $$('.boards .on').forEach(x => x.classList.remove('on')); e.currentTarget.classList.add('on'); $('.trykeys')?.focus(); } }, h('i.cap', { style: { '--k': { Off: 'var(--fill2)', 'Old school': '#cfc6ae', Creamy: '#f6e8d2', Thocky: '#6d5a8c', Clicky: '#4a90d9', Tactile: '#8a6244', Smooth: '#c9473f', Typewriter: '#2f2b28', Bubbles: '#8fd3e8' }[n] } }), n)));
    return [line('Tab and search sounds', 'Opening, closing and switching tabs, searching, bookmarks', sw('sounds')), h('div.line.tall', {}, h('span', {}, 'Keyboard', h('small', {}, 'Every key has its own sound. Plays when you type, on every page')), boards, h('input.trykeys', { type: 'text', placeholder: 'Try it here', 'aria-label': 'Try the keyboard sound', spellcheck: false })), line('Volume', null, vol)];
  }
  // loaded while nothing is happening, so they are there the moment you need them
  function warm() { if (glide.test && !probe) return; if (S.settings.sounds) for (const n of UI) get('s-' + n); const k = S.settings.keys; if (k && k !== 'Off') { map().catch(() => {}); get(file(k)); } }
  function hint() { if (S.soundHint2 || PRIVATE || glide.test) return; S.soundHint2 = true; save(); setTimeout(() => toast('Glide has real keyboard sounds now', { ic: 'keyboard', ms: 14000, action: ['Try it', () => { setKeys('Old school'); setTimeout(() => toast('Old school is on. Change it in Settings > Sound', { ic: 'keyboard', ms: 5000 }), 900); }] }), 5000); }
  return { set probe(f) { probe = f; }, ui, key, demo, setKeys, panel, hint, warm, get, map, names: KEYS_, played, all: UI };
})();
