'use strict';
if (location.hash === '#pepper') document.documentElement.classList.add('pepper');
// The card that pops up when a timer is done, and the noise it makes until somebody does something about it.
const main = document.querySelector('main'), cards = new Map(), el = (t, c, ...k) => { const e = document.createElement(t); if (c) e.className = c; e.append(...k); return e; };
const pic = d => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) s.setAttribute(k, v); for (const x of d) { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', x); s.append(p); } return s; };
const BELL = ['M10.268 21a2 2 0 0 0 3.464 0', 'M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326'], AGAIN = ['M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8', 'M3 3v5h5'], STEPS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20, 25, 30, 45, 60, 90, 120, 180];
let conf = { snooze: 5, loud: 90, sound: 'Beeps' }, cx = null, gain = null, src = null, playing = '';
const say = x => x.late ? `It was done at ${new Date(x.end).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}, while Glide was closed` : x.snoozed ? `Snoozed ${x.snoozed === 1 ? 'once' : x.snoozed + ' times'}` : x.at ? `It’s ${new Date(x.end).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : 'Time’s up';
function card(x) {
  const go = el('button', 'go'), step = d => { const l = d > 0 ? STEPS.find(s => s > conf.snooze) : STEPS.findLast(s => s < conf.snooze); if (l) alarm.op('conf', { snooze: l }); }, less = el('button', 'st', '−'), more = el('button', 'st', '+'), off = el('button', 'off', 'Dismiss'), again = el('button', 'again', pic(AGAIN)), bell = el('span', 'bell', pic(BELL)), h = el('h1', '', x.name || 'Timer'), p = el('p', '', say(x));
  less.ariaLabel = 'Shorter snooze'; more.ariaLabel = 'Longer snooze'; again.ariaLabel = again.title = 'Start it again'; less.onclick = () => step(-1); more.onclick = () => step(1); go.onclick = () => alarm.op('snooze', { id: x.id, minutes: conf.snooze }); off.onclick = () => alarm.op('remove', { id: x.id }); again.onclick = () => alarm.op('again', { id: x.id });
  const e = el('section', 'card', el('div', 'top', bell, el('div', '', h, p), ...(x.at ? [] : [again])), el('div', 'row', el('div', 'snz', less, go, more), off)); e.setAttribute('role', 'alertdialog'); e.ariaLabel = `${x.name || 'Timer'} is done`; e.set = () => { go.textContent = `Snooze ${conf.snooze} min`; }; return e;
}
const amount = () => (conf.loud / 100) ** 1.6 * 1.25;
async function noise(on) {
  const want = on ? conf.sound : ''; if (want === playing) { if (gain) gain.gain.value = amount(); return; } playing = want; try { src?.stop(); } catch { /* not started */ } src = null; if (!want) return cx?.suspend();
  if (!cx) { cx = new AudioContext(); const c = cx.createDynamicsCompressor(); c.threshold.value = -6; c.ratio.value = 12; c.attack.value = .001; c.release.value = .08; gain = cx.createGain(); gain.connect(c); c.connect(cx.destination); } await cx.resume();
  const b = await alarm.op('sound'), a = await cx.decodeAudioData(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); if (playing !== want) return; gain.gain.value = amount(); src = cx.createBufferSource(); src.buffer = a; src.loop = true; src.connect(gain); src.start(); window.sounding = want;
}
const fit = () => { const h = document.body.scrollHeight; if (h !== fit.h) { fit.h = h; alarm.op('tall', { h }); } };
alarm.on(m => {
  conf = m.conf; const ids = new Set(m.list.map(x => x.id)); for (const [id, e] of cards) if (!ids.has(id)) { cards.delete(id); e.classList.add('out'); setTimeout(() => { e.remove(); fit(); }, 210); }
  for (const x of m.list) { let e = cards.get(x.id); if (!e) { cards.set(x.id, e = card(x)); main.append(e); } e.set(); e.classList.toggle('loud', !(m.quiet || []).includes(x.id)); } fit(); noise(m.list.some(x => !(m.quiet || []).includes(x.id))).catch(e => console.error('alarm sound', e.message));
});
