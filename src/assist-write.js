'use strict';
// Writing in documents the way a person does: a click to place the cursor, then real key presses. That is the one thing Word, OneNote, Google Docs,
// Notion and every other editor understands. Also filling cells in a spreadsheet, and reading Google files, which only draw their words.
const MAC = process.platform === 'darwin', wait = ms => new Promise(r => setTimeout(r, ms));
const BITS = { Alt: 1, Ctrl: 2, Meta: 4, Shift: 8 }, NAMED = { Enter: 13, Escape: 27, Tab: 9, Backspace: 8, Delete: 46, Space: 32, Up: 38, Down: 40, Left: 37, Right: 39, Home: 36, End: 35, PageUp: 33, PageDown: 34 };
const PUNCT = { ';': ['Semicolon', 186], ':': ['Semicolon', 186], '=': ['Equal', 187], '+': ['Equal', 187], ',': ['Comma', 188], '<': ['Comma', 188], '-': ['Minus', 189], _: ['Minus', 189], '.': ['Period', 190], '>': ['Period', 190], '/': ['Slash', 191], '?': ['Slash', 191], '`': ['Backquote', 192], '[': ['BracketLeft', 219], '\\': ['Backslash', 220], ']': ['BracketRight', 221], "'": ['Quote', 222], '"': ['Quote', 222], '!': ['Digit1', 49], '@': ['Digit2', 50], '#': ['Digit3', 51], $: ['Digit4', 52], '%': ['Digit5', 53], '&': ['Digit7', 55], '*': ['Digit8', 56], '(': ['Digit9', 57], ')': ['Digit0', 48], ' ': ['Space', 32] };
// What the Mac itself makes of some shortcuts in a plain editor. Editors with shortcuts of their own never get this far.
const MACDO = { 'Meta+a': 'selectAll', 'Meta+z': 'undo', 'Meta+Shift+z': 'redo', 'Meta+b': 'toggleBold', 'Meta+i': 'toggleItalic', 'Meta+u': 'toggleUnderline', 'Meta+Down': 'moveToEndOfDocument', 'Meta+Up': 'moveToBeginningOfDocument', 'Meta+Left': 'moveToLeftEndOfLine', 'Meta+Right': 'moveToRightEndOfLine', 'Meta+Shift+Down': 'moveToEndOfDocumentAndModifySelection', 'Meta+Shift+Up': 'moveToBeginningOfDocumentAndModifySelection', 'Meta+Shift+Left': 'moveToLeftEndOfLineAndModifySelection', 'Meta+Shift+Right': 'moveToRightEndOfLineAndModifySelection', 'Alt+Left': 'moveWordLeft', 'Alt+Right': 'moveWordRight', 'Alt+Shift+Left': 'moveWordLeftAndModifySelection', 'Alt+Shift+Right': 'moveWordRightAndModifySelection', 'Alt+Backspace': 'deleteWordBackward', 'Meta+Backspace': 'deleteToBeginningOfLine' };

// "Mod+Shift+8" -> what to press. Mod is ⌘ on a Mac and Ctrl elsewhere.
function chord(text) {
  const parts = String(text).trim().split(/\+(?=.)/), raw = parts.pop(), mods = new Set();
  for (const p of parts) { const m = { mod: MAC ? 'Meta' : 'Ctrl', cmd: 'Meta', command: 'Meta', meta: 'Meta', ctrl: 'Ctrl', control: 'Ctrl', alt: 'Alt', option: 'Alt', opt: 'Alt', shift: 'Shift' }[p.toLowerCase()]; if (!m) return null; mods.add(m); }
  const alias = { return: 'Enter', esc: 'Escape', arrowup: 'Up', arrowdown: 'Down', arrowleft: 'Left', arrowright: 'Right', del: 'Delete' }, name = alias[raw.toLowerCase()] || Object.keys(NAMED).find(k => k.toLowerCase() === raw.toLowerCase()) || (/^f([1-9]|1[0-2])$/i.test(raw) ? raw.toUpperCase() : null);
  if (!name && [...raw].length !== 1) return null; const hard = mods.has('Ctrl') || mods.has('Meta') || mods.has('Alt');
  const ch = name === 'Space' ? ' ' : name ? '' : hard ? raw.toLowerCase() : raw; return { name, ch, mods, hard, id: [...['Ctrl', 'Alt', 'Meta', 'Shift'].filter(m => mods.has(m)), name || ch].join('+') };
}
function strokes(k) {
  const { name, ch, mods } = k, bits = [...mods].reduce((n, m) => n | BITS[m], 0), arrow = /^(Up|Down|Left|Right)$/.test(name || ''); let key, code, vk, text = '';
  if (name && name !== 'Space') { key = arrow ? 'Arrow' + name : name; code = key; vk = NAMED[name] || 111 + +name.slice(1); if (name === 'Enter') text = '\r'; }
  else { const u = ch.toUpperCase(), p = PUNCT[ch]; key = mods.has('Shift') && /^[a-z]$/.test(ch) ? u : ch; if (/^[A-Z]$/.test(u)) { code = 'Key' + u; vk = u.charCodeAt(0); } else if (/^\d$/.test(ch)) { code = 'Digit' + ch; vk = ch.charCodeAt(0); } else if (p) [code, vk] = p; else { code = ''; vk = 0; } if (!k.hard) text = key; }
  if (k.hard) text = ''; const base = { modifiers: bits, key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk }, act = MAC && MACDO[k.id];
  return [{ ...base, type: text ? 'keyDown' : 'rawKeyDown', ...(text ? { text, unmodifiedText: text } : {}), ...(act ? { commands: [act] } : {}) }, { ...base, type: 'keyUp' }];
}

// "# Title", "- point", "1. step", **bold** and *italic*, and everything else as it is.
function parse(text) {
  const out = []; for (const line of String(text).replace(/\r\n?/g, '\n').split('\n')) { const m = line.match(/^(#{1,3})\s+(.*)$/) || line.match(/^\s*([-*•])\s+(.*)$/) || line.match(/^\s*(\d{1,3}[.)])\s+(.*)$/), k = !m ? 'p' : m[1][0] === '#' ? 'h' + m[1].length : /\d/.test(m[1]) ? 'ol' : 'ul', t = m ? m[2] : line, runs = [];
    let at = 0; for (const b of t.matchAll(/\*\*(\S(?:.*?\S)?)\*\*|(?<![*\w])\*(\S(?:[^*]*?\S)?)\*(?![*\w])/g)) { if (b.index > at) runs.push({ t: t.slice(at, b.index) }); runs.push(b[1] ? { t: b[1], b: true } : { t: b[2], i: true }); at = b.index + b[0].length; } if (at < t.length) runs.push({ t: t.slice(at) }); out.push({ k, runs, n: parseInt(m?.[1]) || 1, raw: line, text: runs.map(r => r.t).join('') }); }
  return out.filter((b, i) => b.text || !(out[i - 1] && out[i - 1].k !== 'p' || out[i + 1] && out[i + 1].k !== 'p' || out[i - 1] && !out[i - 1].text)); // no empty lines around headings and lists
}

const hands = require('./hands');
class Pen { // everything that touches the keyboard of one page. It borrows the keyboard for each stroke and gives it straight back, see hands.js
  constructor({ C, drive, stopped, tab }) { Object.assign(this, { C, drive, stopped, tab }); }
  async hold(f) { this.check(); await hands.take(this.C.wc, this.tab); try { this.check(); return await f(); } finally { await hands.give(); } }
  key(s, session) { hands.mine(s); return this.C.send('Input.dispatchKeyEvent', s, session); }
  check() { if (this.stopped()) { const e = new Error('The person pressed stop.'); e.told = true; throw e; } if (this.C.wc.isDestroyed()) throw new Error('The page was closed.'); this.drive(this.C.wc); }
  async press(keys, times = 1) { const k = typeof keys === 'string' ? chord(keys) : keys; return this.hold(async () => { for (let i = 0; i < times; i++) { this.check(); await hands.breathe(this.C.wc, this.tab); for (let go = 0; go < 3; go++) { for (const s of strokes(k)) await this.key(s); if (!hands.missed()) break; await hands.breathe(this.C.wc, this.tab); } if (times > 1) await wait(12); } }); }
  async type(text) { // letter by letter. A few are on their way at once, always in order
    return this.hold(async () => {
      const all = [...new Intl.Segmenter().segment(text)].map(s => s.segment), send = l => { const going = []; for (const ch of l) if (ch.length > 1) going.push(this.C.send('Input.insertText', { text: ch })); else for (const s of strokes({ ch, mods: new Set() })) going.push(this.key(s)); for (const p of going) p.catch(() => {}); return Promise.all(going); };
      for (let i = 0; i < all.length; i += 8) {
        let l = all.slice(i, i + 8); for (let go = 0; l.length && go < 6; go++) { this.check(); await hands.breathe(this.C.wc, this.tab); await send(l); const n = hands.missed(); l = n ? l.slice(-n) : []; } // the last few didn't get there, because the person clicked somewhere else: once more
        await wait(6);
      }
    });
  }
  async insert(text, session) { return this.hold(() => session ? this.C.send('Input.insertText', { text }, session) : this.C.wc.insertText(text)); }
  async click(x, y, { count = 1, button = 'left', shift = false } = {}) { return this.hold(async () => { const o = { x, y, button, modifiers: shift ? 8 : 0 }; await this.C.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); for (let i = 1; i <= count; i++) { await this.C.send('Input.dispatchMouseEvent', { ...o, type: 'mousePressed', buttons: button === 'right' ? 2 : 1, clickCount: i }); await wait(24); await this.C.send('Input.dispatchMouseEvent', { ...o, type: 'mouseReleased', buttons: 0, clickCount: i }); } }).then(() => wait(90)); }
}

// Writes the parsed lines at the cursor. see(): the line the cursor is in, or null when the page can't tell (Google Docs).
async function compose(pen, blocks, { app, see, begin = null }) {
  const star = /^(office|gdocs)$/.test(app) ? '*' : '-', head = /^(office|gdocs)$/.test(app); let prev = begin, plain = false, toldHead = true; const look = async () => { await wait(70); return see ? see() : null; };
  const run = async (r, off) => { const k = off ? null : r.b ? 'Mod+b' : r.i ? 'Mod+i' : null; if (k) await pen.press(k); await pen.type(r.t); if (k) await pen.press(k); };
  const start = await look(); if (start?.list && !start.text) prev = { k: 'any' }; // the cursor waits in an empty list item
  for (const [i, b] of blocks.entries()) {
    const list = /^[uo]l$/.test(b.k), was = prev && /^([uo]l|any)$/.test(prev.k);
    if (i) { await pen.press('Enter'); if (was && !plain && prev.k !== b.k && prev.k !== 'any') { await wait(60); const l = await look(); if (!l || l.list) await pen.press('Enter'); } } // Return on an empty item ends the list
    else if (was && !list) await pen.press('Enter');
    if (list && !(was && (prev.k === b.k || prev.k === 'any') && !plain)) { const mark = b.k === 'ol' ? (plain ? b.n : 1) + '.' : star; await pen.type(mark + ' '); if (!plain) { const l = await look(); if (l && !l.list && new RegExp('^' + mark.replace(/[.*]/g, '\\$&')).test(l.text)) plain = true; } }
    if (b.k[0] === 'h') {
      let made = false; if (head) { await pen.press('Mod+Alt+' + b.k[1]); await wait(60); } else { await pen.type('#'.repeat(+b.k[1]) + ' '); const l = await look(); made = !l || !/^#/.test(l.text); if (!made) await pen.press('Backspace', +b.k[1] + 1); }
      if (head) { for (const r of b.runs) await run(r, true); const l = await look(); if (l && !l.heading) { toldHead = false; await pen.press(MAC ? 'Mod+Shift+Left' : 'Shift+Home'); await pen.press('Mod+b'); await pen.press('Right'); await pen.press('Mod+b'); } }
      else if (made) for (const r of b.runs) await run(r, true); else { toldHead = false; await pen.press('Mod+b'); for (const r of b.runs) await pen.type(r.t); await pen.press('Mod+b'); }
    } else for (const r of b.runs) await run(r);
    prev = b;
  }
  return { heads: toldHead, lists: !plain };
}

// Google Docs, Sheets and Slides draw their words, but give them as text to whoever may open the file. Same sign-in, same file, nothing else.
async function google(wc, limit = 200000) {
  let u; try { u = new URL(wc.getURL()); } catch { return null; } const m = u.hostname === 'docs.google.com' && u.pathname.match(/^\/(document|spreadsheets|presentation)\/(?:u\/\d+\/)?d\/([\w-]{20,})(?=\/|$)/); if (!m || m[2] === 'e') return null;
  const at = `https://docs.google.com${m[0]}/export`, gid = (u.hash + u.search).match(/gid=(\d+)/)?.[1], url = m[1] === 'document' ? at + '?format=txt' : m[1] === 'spreadsheets' ? `${at}?format=csv${gid ? '&gid=' + gid : ''}` : at + '/txt';
  try { const r = await wc.session.fetch(url, { credentials: 'include', signal: AbortSignal.timeout(9000) }); if (!r.ok || !/text\/(plain|csv)/.test(r.headers.get('content-type') || '')) return null; return (await r.text()).replace(/^\ufeff/, '').replace(/\r\n/g, '\n').slice(0, limit); } catch { return null; }
}
module.exports = { chord, strokes, parse, compose, google, Pen, MAC };
