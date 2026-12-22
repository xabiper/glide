'use strict';
/* Real recordings, all CC0 (who made them: ui/media/CREDITS.txt). A keyboard is one file with many separate strokes in it, so it never sounds the
   same twice. Glide only ever knows that a key was pressed (and if it was space, enter or delete), never which one. */
const Sound = (() => {
  const R = Math.random, files = new Map(), played = []; let cx, out, idle, strokes = null, probe = null, waking = false, lastUI = 0, lastKey = 0, lastPick = -1;
  const KEYS_ = ['Off', 'Creamy', 'Thocky', 'Clicky', 'Typewriter', 'Bubbles'], UI = 'open close shatter burn hole search go tick on off mark done snap'.split(' ');

  /* ---- playing them ---- */
  function context() {
    if (!cx) { cx = new AudioContext({ latencyHint: 'interactive', sampleRate: 44100 }); const c = cx.createDynamicsCompressor(); c.threshold.value = -9; c.ratio.value = 5; c.attack.value = .001; c.release.value = .09; out = cx.createGain(); out.connect(c); c.connect(cx.destination); }
  }
  function wake() {
    context();
    clearTimeout(idle); idle = setTimeout(() => cx.suspend(), 45000); // asleep when nobody needs it
    if (cx.state === 'running') return true; if (waking) return false; waking = true; cx.resume().finally(() => { waking = false; }); return true; // while it wakes up, only the first sound counts, or they would all play at once
  }
  const get = n => { let p = files.get(n); if (!p) { files.set(n, p = glide.media(n + '.wav').then(b => { context(); return cx.decodeAudioData(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); }).then(b => p.now = b)); p.catch(e => { files.delete(n); console.error('sound', n, e.message); }); } return p; };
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
  function key(k = 'key', up = false, name = S?.settings.keys) {
    if (up || !name || name === 'Off' || !KEYS_.includes(name)) return; const now = performance.now(); if (now - lastKey < 12) return; lastKey = now; played.push('key:' + k); if (played.length > 60) played.shift(); if (glide.test && !probe) return;
    const n = name.toLowerCase(), l = strokes?.[n]?.[k]; if (!l) { map().catch(() => {}); get('k-' + n); return; } let i = Math.floor(R() * l.length); if (i === lastPick && l.length > 1) i = (i + 1) % l.length; lastPick = i;
    play('k-' + n, { part: l[i], gain: .86 + R() * .24, rate: .985 + R() * .03, pan: k === 'key' ? (R() - .5) * .3 : 0 });
  }
  const kind = e => e.key === 'Enter' ? 'enter' : e.code === 'Space' ? 'space' : e.key === 'Backspace' ? 'back' : e.key?.length === 1 ? 'key' : null;
  const typing = e => { const t = e.target; return t.isContentEditable || t.tagName === 'TEXTAREA' || t.tagName === 'INPUT' && !/^(range|checkbox|radio|button|file|color)$/.test(t.type); };
  for (const n of ['keydown', 'keyup']) addEventListener(n, e => { if (e.repeat || e.metaKey || e.ctrlKey || !e.isTrusted || !typing(e)) return; const k = kind(e); if (k) key(k, n === 'keyup'); }, true);
  // A few keys in a row, to hear a board when you pick it.
  async function demo(name) { const l = ['key', 'key', 'key', 'space', 'key', 'key', 'key', 'enter']; await Promise.all([map(), get('k-' + name.toLowerCase())]).catch(() => {}); let at = 0; l.forEach(k => { setTimeout(() => { lastKey = 0; key(k, false, name); }, at); at += 95 + R() * 75; }); }

  /* ---- the settings page ---- */
  const setKeys = n => { S.settings.keys = n; pushSettings(); save(); if (n !== 'Off') demo(n); };
  function panel(line, sw) {
    const vol = h('input.vol', { type: 'range', min: 0, max: 100, value: Math.round((S.settings.soundVol ?? .6) * 100), 'aria-label': 'Volume', oninput: e => { S.settings.soundVol = e.target.value / 100; fillVol(); save(); }, onchange: () => S.settings.keys !== 'Off' ? key('key') : ui('open', true) }), fillVol = () => vol.style.setProperty('--v', vol.value + '%'); fillVol();
    const boards = h('div.boards', {}, KEYS_.map(n => h('button', { className: S.settings.keys === n ? 'on' : '', onclick: e => { setKeys(n); $$('.boards .on').forEach(x => x.classList.remove('on')); e.currentTarget.classList.add('on'); $('.trykeys')?.focus(); } }, h('i.cap', { style: { '--k': { Off: 'var(--fill2)', Creamy: '#f3e3c7', Thocky: '#5b6b7d', Clicky: '#4a90d9', Typewriter: '#2f2b28', Bubbles: '#8fd3e8' }[n] } }), n)));
    return [line('Tab and search sounds', 'Opening, closing and switching tabs, searching, bookmarks', sw('sounds')), h('div.line.tall', {}, h('span', {}, 'Keyboard', h('small', {}, 'Plays when you type, on every page')), boards, h('input.trykeys', { type: 'text', placeholder: 'Try it here', 'aria-label': 'Try the keyboard sound', spellcheck: false })), line('Volume', null, vol)];
  }
  // loaded while nothing is happening, so they are there the moment you need them
  function warm() { if (glide.test && !probe) return; if (S.settings.sounds) for (const n of UI) get('s-' + n); const k = S.settings.keys; if (k && k !== 'Off') { map().catch(() => {}); get('k-' + k.toLowerCase()); } }
  function hint() { if (S.soundHint2 || PRIVATE || glide.test) return; S.soundHint2 = true; save(); setTimeout(() => toast('Glide has real keyboard sounds now', { ic: 'keyboard', ms: 14000, action: ['Try creamy', () => { setKeys('Creamy'); setTimeout(() => toast('Creamy is on. Change it in Settings > Sound', { ic: 'keyboard', ms: 5000 }), 900); }] }), 5000); }
  return { set probe(f) { probe = f; }, ui, key, demo, setKeys, panel, hint, warm, get, map, names: KEYS_, played, all: UI };
})();
