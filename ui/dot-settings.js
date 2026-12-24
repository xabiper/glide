'use strict';
/* ---------- Dot's page in Settings: the switch, and what the Mac has to allow first ---------- */
const Dot = (() => {
  let I = { can: false }, busy = false, poll = null; const look = async () => { I = await glide.dot('info').catch(() => ({ can: false })); };
  const W = glide.win, PC = W ? 'PC' : 'Mac'; const face = () => h('i.dotface', { 'aria-hidden': 'true' }, h('b'), h('b'));
  const step = (what, name, why, need) => h('div.line', {}, h('span', {}, name, h('small', {}, why)), I[what] ? h('span.dk', {}, icon('check')) : h('button.btn' + (need ? '.pri' : ''), { onclick: async e => { e.currentTarget.textContent = 'Opening…'; took(await glide.dot('allow', what)); watch(); } }, 'Allow…'));
  async function turn() { if (busy) return; busy = true; took(await glide.dot('turn', !I.on).catch(() => I)); busy = false; watch(); }
  function took(i) { if (!i) return; const was = JSON.stringify(I); I = i; if (JSON.stringify(i) !== was && prefTab === 'Dot' && !$('#prefs').hidden) $('#prefs .pg')?.replaceChildren(...rows(line0)); }
  function watch() { clearInterval(poll); if (!I.on || I.access && I.screen && I.mic) return; poll = setInterval(async () => { if (prefTab !== 'Dot' || $('#prefs').hidden) return clearInterval(poll); took(await glide.dot('info').catch(() => null)); if (I.access && I.screen && I.mic) clearInterval(poll); }, 1500); } // ticks appear by themselves
  const EARS = { 'On click': 'click', 'When I say Dot': 'word', 'Always': 'always' }, HOW = { click: 'Click it and talk. The microphone is off the rest of the time', word: 'Say “Dot” first, like “Dot, open Notes”. Click the little microphone on it to mute', always: 'It takes everything said near it as meant for it, also other people and videos. The words go to Claude or Codex. Click the little microphone on it to mute' };
  let line0 = null; const rows = line => [
    h('div.dothead', {}, face(), h('p', {}, h('b', {}, 'Dot'), h('small', {}, 'A little helper at the top of your screen. Talk to it and it uses your ' + PC + ' for you.')), h('button.sw' + (I.on ? '.on' : ''), { role: 'switch', 'aria-label': 'Dot', 'aria-checked': String(!!I.on), disabled: !I.can, onclick: turn })),
    !I.can && line('Not here', 'Dot’s helper program is missing from this copy of Glide'),
    I.on && !I.brain && line('Needs Claude or Codex', 'Open the assistant and it will help you set one up'),
    I.on && !W && step('access', 'Accessibility', 'So it can click and type. In System Settings, switch on Glide', true), I.on && !W && step('screen', 'Screen Recording', 'So it can see games and pictures. Glide may have to restart', I.access), I.on && step('mic', 'Microphone', 'So you can talk to it. Your voice is turned into text on this ' + PC, I.access && !W),
    I.on && h('div.line.dotears', {}, h('span', {}, 'Listens', h('small', {}, HOW[I.ears] || HOW.click)), seg(Object.keys(EARS), Object.keys(EARS).find(k => EARS[k] === I.ears) || 'On click', async n => took(await glide.dot('ears', EARS[n]).catch(() => I)))),
    I.on && line('Talk or stop', 'Click it, or use this from any app', h('kbd', {}, W ? 'Ctrl+Alt+Space' : '⌥⇧Space')), I.on && line('Where it sits', 'Drag it anywhere', h('button.btn', { onclick: () => glide.dot('home') }, 'Back to the top')),
    h('p.dotnote', {}, 'Dot asks before it sends, deletes, buys or closes anything, and the first time it uses an app you didn’t mention. It never touches passwords, ' + (W ? 'Family Safety, Windows Settings, apps that run as administrator' : 'Screen Time, System Settings') + ' or the command line. What it reads on your screen goes to Claude or Codex, so close private things first.'),
  ].filter(Boolean);
  return { look, took, page: line => { line0 = line; watch(); return rows(line); }, get on() { return I.on; } };
})();
