'use strict';
/* ---------- What Dot can look like. Drawn here, used by Dot itself, by its page in Settings and by src/dot.js for the names ----------
   Numbers are Dot's own pixels: its body is the square from 0,0 to 60,60. c: light, middle and dark colour, mk: the lines of its face.
   back and front are part of the body; face moves along with the eyes. .wag and .bob only move while Dot is doing something. */
const DotLooks = (() => {
  const two = s => s + `<g transform="matrix(-1 0 0 1 60 0)">${s}</g>`, ROUND = 'M30 0a30 30 0 1 1 0 60a30 30 0 1 1 0-60Z';
  const L = {
    dot: { name: 'Classic', c: ['#9fdcff', '#3fa9f5', '#1672c9'], mk: '#0d3f6d', d: ROUND },
    cat: { name: 'Cat', c: ['#8a8fa3', '#565b70', '#33364a'], mk: '#14151f', d: ROUND, eye: '#f6ef9a',
      back: '<path class="wag" d="M45 53Q63 55 62 41Q61 35 65 31" fill="none" stroke="var(--dc2)" stroke-width="6.5" stroke-linecap="round"/>' + two('<path d="M4 22L4-6Q5-10 9-8L28 4Z" fill="var(--dc)" stroke="#0003" stroke-width=".5"/><path d="M9 11L8.6-1.5L18 4Z" fill="#ffb3c4"/>'),
      face: two('<path d="M11 42.5L-3 39.5M11 46L-2.5 48" stroke="#ffffffb0" stroke-width="1.3" stroke-linecap="round"/>') + '<path d="M27 38.6h6q1 0 .4 1l-2.5 2.7q-.9.8-1.8 0l-2.5-2.7q-.6-1 .4-1Z" fill="#ff9db3"/>', mouth: 'M6 5.5Q9 9.5 12 5.5Q15 9.5 18 5.5' },
    ghost: { name: 'Ghost', c: ['#f7f6ff', '#d6d5fb', '#9d9be6'], mk: '#4c4a92', d: 'M30-2C48-2 58 10 58 28L58 56Q58 62 53 59Q48 55 44 59Q39 64 35 59Q30 55 25 59Q21 64 16 59Q12 55 7 59Q2 62 2 56L2 28C2 10 12-2 30-2Z',
      back: two('<path class="wag" d="M4 33Q-6 31-6 38Q-6 44 5 44Z" fill="var(--dc)" stroke="#0002" stroke-width=".5"/>') },
    robot: { name: 'Robot', c: ['#f3f7fa', '#b8c5d2', '#7a8a9b'], mk: '#7df0ff', d: 'M16 2H44Q59 2 59 17V43Q59 58 44 58H16Q1 58 1 43V17Q1 2 16 2Z', eye: '#7df0ff', square: true,
      back: '<g class="bob"><path d="M30 4V-7" stroke="#7a8a9b" stroke-width="3"/><circle class="lamp" cx="30" cy="-9" r="4.5" fill="#ff6b6b" stroke="#0003" stroke-width=".5"/></g>' + two('<rect x="-5" y="21" width="9" height="18" rx="3.5" fill="var(--dc2)"/>'), front: '<rect x="6" y="10" width="48" height="42" rx="12" fill="#1b2631"/><path d="M12 14.5Q30 10.5 48 14.5" stroke="#ffffff22" stroke-width="1.5" fill="none" stroke-linecap="round"/>' },
    monster: { name: 'Monster', c: ['#dcb6ff', '#a35ff0', '#6a2cb8'], mk: '#38106e', d: ROUND, one: true,
      back: two('<path d="M8 15Q-3 6 1-9Q9 0 23 3Z" fill="#ffe9c4" stroke="#0003" stroke-width=".5"/>') + two('<ellipse cx="19" cy="59.5" rx="9" ry="4.5" fill="var(--dc2)"/>'), front: '<g fill="#ffffff30"><circle cx="8" cy="38" r="3"/><circle cx="13" cy="46" r="2"/><circle cx="52" cy="37" r="2.5"/><circle cx="47.5" cy="46" r="3"/></g>', face: '<path d="M33.5 44.5l4.5-.9l-1.5 5Z" fill="#fff"/>' },
    frog: { name: 'Frog', c: ['#cdf592', '#70cf40', '#3a911d'], mk: '#1f5c10', d: 'M30 9C50 9 62 20 62 37C62 53 48 60 30 60C12 60-2 53-2 37C-2 20 10 9 30 9Z', eyes: [[16, 10], [44, 10]], big: true,
      back: two('<circle cx="16" cy="10" r="13.5" fill="var(--dc)" stroke="#0003" stroke-width=".5"/>'), front: two('<circle cx="16" cy="12" r="12.5" fill="var(--dc)"/>') + '<ellipse cx="30" cy="53" rx="19" ry="7" fill="#ffffff3d"/>', face: '<path d="M27 28.5h.01M33 28.5h.01" stroke="var(--mk)" stroke-width="2.2" stroke-linecap="round"/>', mouth: 'M3 3Q12 11 21 3' },
    slime: { name: 'Slime', c: ['#ffd6ec', '#ff85c2', '#d5458f'], mk: '#7c1853', d: 'M30 1C46 1 55 13 57 30C58 42 67 51 61 57.5C57 62 51 58 46 60C42 62.5 38 59 33 61C27 63 23 59 18 60.5C12 62 4 62 0 58C-6 52 2 43 3 30C5 13 14 1 30 1Z', jelly: true,
      front: '<g fill="#ffffff66"><circle cx="50" cy="45" r="3"/><circle cx="54.5" cy="52" r="1.8"/><circle cx="9" cy="49" r="3.6"/><circle cx="14.5" cy="55" r="1.8"/></g>' },
    planet: { name: 'Planet', c: ['#b9fff0', '#38ccb6', '#0f807c'], mk: '#07504d', d: ROUND,
      back: '<g transform="rotate(-9 30 47)"><path d="M-7 47A37 9.5 0 0 1 67 47" fill="none" stroke="#e0a94a" stroke-width="4.5"/></g><circle class="bob" cx="59" cy="1" r="5" fill="#fff0c9" stroke="#0002" stroke-width=".5"/>', front: '<g fill="none" stroke="#ffffff38" stroke-width="4" stroke-linecap="round"><path d="M12 8Q30 13 48 8"/><path d="M4 41Q8 43 13 43.5"/></g><g transform="rotate(-9 30 47)"><path d="M-7 47A37 9.5 0 0 0 67 47" fill="none" stroke="#ffd98a" stroke-width="4.5" stroke-linecap="round"/></g>', up: 4 },
    flame: { name: 'Flame', c: ['#ffe67a', '#ff9d31', '#ef5320'], mk: '#7d2400', d: 'M32-15C34-5 52 4 57 25C62 45 50 60 30 60C10 60-2 45 3 27C5 19 10 15 11 4C17 8 19 11 20 15C21 4 25-6 32-15Z', flick: true,
      front: '<path class="lick" d="M31 7C34 15 49 22 50 38C51 51 42 57 30 57C18 57 9 51 10 39C11 31 17 28 19 20C22 22 23 24 24 26C25 19 27 13 31 7Z" fill="#fff2a0" opacity=".5"/>' },
    penguin: { name: 'Penguin', c: ['#6e86ad', '#34486b', '#1b2745'], mk: '#22304c', d: ROUND, beak: true,
      back: two('<path class="wag" d="M4 25Q-9 36-6 47Q2 46 8 38Z" fill="var(--dc2)"/>') + two('<ellipse cx="20" cy="60" rx="8.5" ry="4" fill="#ffa62b" stroke="#0003" stroke-width=".5"/>'), front: '<path d="M30 17C25 8 7 10 6.5 27C6.3 33 8 37 9 40C10 52 19 57.5 30 57.5C41 57.5 50 52 51 40C52 37 53.7 33 53.5 27C53 10 35 8 30 17Z" fill="#fbfcff"/>', face: '<path class="beak" d="M23 40.5Q30 35 37 40.5Q30 47 23 40.5Z" fill="#ffab2e" stroke="#d97a00" stroke-width="1"/>' },
  };
  const grad = k => `<defs><radialGradient id="dl-${k}" cx=".36" cy=".26" r=".82"><stop offset="0" stop-color="var(--dc3)"/><stop offset=".5" stop-color="var(--dc)"/><stop offset="1" stop-color="var(--dc2)"/></radialGradient><linearGradient id="ds-${k}" x2="0" y2="1"><stop offset=".62" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".17"/></linearGradient></defs>`;
  const skin = k => { const l = L[k]; return `${grad(k)}${l.back || ''}<path d="${l.d}" fill="url(#dl-${k})" stroke="#0003" stroke-width=".5"/>${l.front || ''}<path d="${l.d}" fill="url(#ds-${k})"/>`; };
  const wear = (el, k) => { const l = L[k]; ['--dc3', '--dc', '--dc2'].forEach((n, i) => el.style.setProperty(n, l.c[i])); el.style.setProperty('--mk', l.mk); };
  // a still picture of one, for choosing
  function pic(k) {
    const l = L[k], up = l.up || 0, at = l.one ? [[30, 22.5]] : l.eyes || [[19.25, 27 - up], [40.75, 27 - up]], s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '-13 -17 86 86'); s.setAttribute('aria-hidden', 'true'); wear(s, k);
    const eye = ([x, y]) => (l.square ? `<rect x="${x - 10}" y="${y - 12}" width="20" height="24" rx="7" fill="${l.eye}"/>` : `<ellipse cx="${x}" cy="${y}" rx="${l.one ? 15 : 10}" ry="${l.one ? 14.5 : 12}" fill="${l.eye || '#fff'}" stroke="#0b2c4a30"/>`) + `<ellipse cx="${x}" cy="${y + 1}" rx="${l.one ? 8 : 5.5}" ry="${l.one ? 8.5 : 6.3}" fill="#14202c"/><circle cx="${x - (l.one ? 3 : 2)}" cy="${y - (l.one ? 2.5 : 1.6)}" r="${l.one ? 3 : 2.2}" fill="#fff"/>`;
    s.innerHTML = skin(k) + '<ellipse cx="20" cy="9" rx="8" ry="3.8" fill="#ffffff80" transform="rotate(-24 20 9)"/>' + at.map(eye).join('') + (l.beak ? '' : `<path d="${l.mouth || 'M7 5Q12 9 17 5'}" transform="translate(${l.big ? 14 : 21} ${(l.big ? 34 : 40) - up}) scale(${l.big ? 1.33 : .75})" fill="none" stroke="var(--mk)" stroke-width="${l.big ? 1.7 : 2.6}" stroke-linecap="round" stroke-linejoin="round"/>`) + (l.face || ''); return s;
  }
  return { L, names: Object.fromEntries(Object.entries(L).map(([k, l]) => [k, l.name])), skin, wear, pic };
})();
if (typeof module !== 'undefined') module.exports = DotLooks;
