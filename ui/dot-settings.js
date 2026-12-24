'use strict';
/* ---------- Dot's page in Settings: the switch, and what the Mac has to allow first ---------- */
const Dot = (() => {
  let I = { can: false }, busy = false, poll = null; const look = async () => { I = await glide.dot('info').catch(() => ({ can: false })); };
  const W = glide.win, PC = W ? 'PC' : 'Mac'; const face = () => h('i.dotface', { 'aria-hidden': 'true' }, h('b'), h('b'));
  const step = (what, name, why, need) => h('div.line', {}, h('span', {}, name, h('small', {}, why)), I[what] ? h('span.dk', {}, icon('check')) : h('button.btn' + (need ? '.pri' : ''), { onclick: async e => { e.currentTarget.textContent = 'Opening…'; took(await glide.dot('allow', what)); watch(); } }, 'Allow…'));
  async function turn() { if (busy) return; busy = true; took(await glide.dot('turn', !I.on).catch(() => I)); busy = false; watch(); }
  function took(i) { if (!i) return; const was = JSON.stringify(I); I = i; if (JSON.stringify(i) !== was && prefTab === 'Dot' && !$('#prefs').hidden) $('#prefs .pg')?.replaceChildren(...rows(line0)); }
  const settled = () => I.access && I.screen && I.mic && I.sharp?.at == null && I.speech?.at == null && Date.now() > soon; let soon = 0;
  function watch() { clearInterval(poll); if (!I.on || settled()) return; poll = setInterval(async () => { if (prefTab !== 'Dot' || $('#prefs').hidden) return clearInterval(poll); took(await glide.dot('info').catch(() => null)); if (settled()) clearInterval(poll); }, I.sharp?.at != null || I.speech?.at != null || Date.now() < soon ? 500 : 1500); } // ticks appear by themselves
  const EARS = { 'On click': 'click', 'When I say Dot': 'word', 'Always': 'always' }, HOW = { click: 'Click it and talk. The microphone is off the rest of the time', word: 'Say “Dot” first, like “Dot, open Notes”. Click the little microphone on it to mute', always: 'It takes everything said near it as meant for it, also other people and videos. The words go to Claude or Codex. Click the little microphone on it to mute' };
  const act = async (op, a) => { soon = Date.now() + 9000; took(await glide.dot(op, a).catch(() => I)); watch(); }, mb = n => Math.round(n / 1e6) + ' MB';
  const getter = (p, op, get, off) => p.at != null ? h('span.dget', { role: 'progressbar', 'aria-valuenow': Math.round(p.at * 100) }, h('i', { style: `width:${(p.at * 100).toFixed(1)}%` }), h('b', {}, Math.round(p.at * 100) + '%')) : p.have ? off : h('button.btn', { onclick: () => act(op, get) }, 'Get it, ' + mb(p.size));
  const LOUD = { Soft: .55, Normal: 1, Loud: 1.4 }; // how loud the voice is next to everything else
  function voices(s) {
    const pick = (k, name, how) => h('button.dv' + (s.voice === k ? '.on' : ''), { 'aria-pressed': String(s.voice === k), onclick: () => act('voice', k) }, name, h('small', {}, how)), group = (l, name) => h('div.dvs', { role: 'group', 'aria-label': name }, h('em', {}, name), Object.entries(s.voices).filter(([k]) => k[0] === l).map(([k, [n, how]]) => pick(k, n, how)));
    return h('div.line.dotvoice', {}, h('span', {}, 'Voice', h('small', {}, s.voice === 'off' ? 'Off. Dot answers in text. Pick one to hear it' : 'Dot says its answers out loud. The voice is made by your computer, not a real person')), h('div.dvr', {}, s.voice !== 'off' && seg(Object.keys(LOUD), Object.keys(LOUD).find(k => LOUD[k] === s.loud) || 'Normal', n => act('loud', LOUD[n])), h('button.btn', { onclick: () => act('voice', s.voice === 'off' ? 'gone' : 'off') }, s.voice === 'off' ? 'Delete voices' : 'Turn off')), group('F', 'Female'), group('M', 'Male'));
  }
  let line0 = null; const rows = line => [
    h('div.dothead', {}, face(), h('p', {}, h('b', {}, 'Dot'), h('small', {}, 'A little helper at the top of your screen. Talk to it and it uses your ' + PC + ' for you.')), h('button.sw' + (I.on ? '.on' : ''), { role: 'switch', 'aria-label': 'Dot', 'aria-checked': String(!!I.on), disabled: !I.can, onclick: turn })),
    !I.can && line('Not here', 'Dot’s helper program is missing from this copy of Glide'),
    I.on && !I.brain && line('Needs Claude or Codex', 'Open the assistant and it will help you set one up'),
    I.on && (W ? I.mic : I.access && I.screen && I.mic) && line('Allowed on this ' + PC, W ? 'The microphone' : 'Accessibility, Screen Recording and the microphone', h('span.dk', {}, icon('check'))),
    I.on && !(W ? I.mic : I.access && I.screen && I.mic) && [!W && step('access', 'Accessibility', 'So it can click and type. In System Settings, switch on Glide', true), I.on && !W && step('screen', 'Screen Recording', 'So it can see games and pictures. Glide may have to restart', I.access), step('mic', 'Microphone', 'So you can talk to it. Your voice is turned into text on this ' + PC, I.access && !W)],
    I.on && h('div.line.dotears', {}, h('span', {}, 'Listens', h('small', {}, HOW[I.ears] || HOW.click)), seg(Object.keys(EARS), Object.keys(EARS).find(k => EARS[k] === I.ears) || 'On click', async n => took(await glide.dot('ears', EARS[n]).catch(() => I)))),
    I.on && I.sharp && line('Sharper hearing', I.sharp.sorry || (I.sharp.have ? 'On. It gets more words right and knows a groan, a laugh or a sigh when it hears one' : 'Gets more words right, and knows a groan, a laugh or a sigh when it hears one. Uses about 3 GB of memory while you talk'), getter(I.sharp, 'sharp', true, h('button.btn', { onclick: () => act('sharp', false) }, 'Delete'))),
    I.on && I.speech && (I.speech.have && I.speech.at == null ? voices(I.speech) : line('Voice', I.speech.sorry || 'Dot answers out loud, in one of ten voices, five female and five male. One big download', getter(I.speech, 'voice', 'get'))),
    I.on && line('Talk or stop', 'Click it, or use this from any app', h('kbd', {}, W ? 'Ctrl+Alt+Space' : '⌥⇧Space')), I.on && line('Where it sits', 'Drag it anywhere', h('button.btn', { onclick: () => glide.dot('home') }, 'Back to the top')),
    h('p.dotnote', {}, 'Dot asks before it sends, deletes, buys or closes anything, and the first time it uses an app you didn’t mention. It never touches passwords, ' + (W ? 'Family Safety, Windows Settings, apps that run as administrator' : 'Screen Time, System Settings') + ' or the command line. What it reads on your screen goes to Claude or Codex, so close private things first.'),
  ].flat().filter(Boolean);
  return { look, took, page: line => { line0 = line; watch(); return rows(line); }, get on() { return I.on; } };
})();
