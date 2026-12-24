'use strict';
// The assistant's own hand. Chromium gives the keyboard to whatever is clicked, so a click by the assistant used to take the cursor away from the person, and what they were typing landed
// in the page. Now the hand borrows the keyboard for a moment, keeps every key the person presses meanwhile, gives the keyboard back and then types those keys where they belong.
const wait = ms => new Promise(r => setTimeout(r, ms)), EDIT = { v: 'paste', c: 'copy', x: 'cut', a: 'selectAll', z: 'undo' };
let host = null, held = null, depth = 0, lastKey = { at: 0, id: 0 }, gave = null, replaying = false, turn = Promise.resolve();
const sign = i => `${/up/i.test(i.type) ? 'up' : 'down'}|${i.code || i.key}`;
const inOrder = f => (turn = turn.then(f, f)); // borrowing and giving back never overlap

// Every key pressed in a page or in Glide's window comes by here first. True: it was the person's and is kept for later.
function key(wc, e, i) {
  if (replaying) return false; const k = held && sign(i), n = held?.mine.get(k);
  if (n) { held.mine.set(k, n - 1); if (wc !== held.wc) { e.preventDefault(); if (/down/i.test(i.type)) held.missed.push(i.code || i.key); } return false; } // the assistant's own key. In the wrong place it must do nothing
  if (i.type === 'keyDown') lastKey = { at: Date.now(), id: wc.id };
  // The keyboard changes hands in the browser a few milliseconds before or after we hear of it. A key that falls in between would be lost, so it is kept or brought along too.
  if (!held && gave && wc === gave.wc && Date.now() - gave.when < 120 && !(i.meta || i.control)) { e.preventDefault(); if (i.type === 'keyDown') { const g = gave; setImmediate(() => replay([i], host.place(g))); } return true; }
  if (!held || held.lost || held.place === 'none' || wc !== held.wc && wc !== (held.place ? held.place !== 'same' && host.place(held) : host.place({}))) return false; if (i.meta || i.control) { if (!EDIT[i.key?.toLowerCase()] || i.alt) return false; }
  e.preventDefault(); if (i.type === 'keyDown') held.caught.push(i); if (!depth) setImmediate(() => inOrder(() => depth ? undefined : back())); return true;
}
const typing = (ms, id) => Date.now() - lastKey.at < ms && (id === undefined || lastKey.id === id);
async function quiet(ms, most, id) { const t = Date.now(); while (typing(ms, id) && Date.now() - t < most) await wait(60); }

function replay(l, to) {
  if (!to || to.isDestroyed()) return; replaying = true;
  try { for (const i of l) {
    if (i.meta || i.control) { to[EDIT[i.key.toLowerCase()]](); continue; }
    const modifiers = ['shift', 'alt'].filter(m => i[m]), keyCode = i.key === ' ' ? 'Space' : i.key.replace(/^Arrow/, ''); to.sendInputEvent({ type: 'keyDown', keyCode, modifiers }); if (i.key.length === 1 || i.key === 'Enter') to.sendInputEvent({ type: 'char', keyCode: i.key === 'Enter' ? 'Return' : i.key, modifiers }); to.sendInputEvent({ type: 'keyUp', keyCode, modifiers });
  } } finally { replaying = false; }
}
// The part of a page that had the cursor, like the document inside Word. Coming back to a page puts the keyboard at its outside again, so that part gets it back by name.
const parts = new WeakMap(), frameOf = wc => { try { const f = wc.focusedFrame; return f && !f.detached ? f : null; } catch { return null; } };
// Chromium also drops the box in such a part, so that is remembered there, with the place in its text.
const SPOT = how => `(k=>{${how === 'keep' ? "let a=document.activeElement;while(a?.shadowRoot?.activeElement)a=a.shadowRoot.activeElement;const s=getSelection();Object.defineProperty(window,k,{value:a&&a!==document.body?{a,r:a.isContentEditable&&s.rangeCount?s.getRangeAt(0).cloneRange():null}:null,configurable:true})" : "const v=window[k];delete window[k];if(v?.a.isConnected){v.a.focus({preventScroll:true});if(v.r){const s=getSelection();s.removeAllRanges();s.addRange(v.r)}}"}})(Symbol.for('spot'))`;
async function inside(wc) {
  const f = parts.get(wc); parts.delete(wc); if (!f || f === wc.mainFrame || f.detached || frameOf(wc) === f) return;
  await run(f, `(window.focus(),${SPOT('put')})`); for (let i = 0; i < 10 && frameOf(wc) !== f; i++) await wait(10);
}
// A box in such a part can also have been chosen before the keyboard is borrowed, like the hidden one Google Docs listens in.
const run = (f, c) => Promise.race([f.executeJavaScript(c).catch(() => null), wait(250).then(() => null)]);
async function chosen(wc) {
  if (parts.has(wc) || !await run(wc.mainFrame, "document.activeElement?.tagName==='IFRAME'")) return;
  const l = wc.mainFrame.framesInSubtree.filter(f => f !== wc.mainFrame && !f.detached).slice(0, 24), got = await Promise.all(l.map(f => run(f, "(a=>document.hasFocus()&&!!a&&a!==document.body&&a.tagName!=='IFRAME')(document.activeElement)"))), f = l[got.indexOf(true)];
  if (f) { await run(f, SPOT('keep')); parts.set(wc, f); }
}
async function back() {
  const g = held; if (!g) return;
  if (!g.wc.isDestroyed()) { const f = frameOf(g.wc); if (f && f !== g.wc.mainFrame) { parts.set(g.wc, f); await run(f, SPOT('keep')); } }
  await host.ui('keys', { back: true }).catch(() => {}); if (g.place === 'same' && g.spot && !g.wc.isDestroyed() && (g.caught.length || typing(8000, g.wc.id))) await host.spot(g.wc, 'back').catch(() => {});
  held = null; gave = /glide|page/.test(g.place) && !g.lost ? { wc: g.wc, place: g.place, at: g.at, when: Date.now() } : null; /* at: which page, when: the time */ if (g.caught.length) replay(g.caught, g.place === 'same' ? g.wc : host.place(g));
}
const Hands = {
  start(h) { host = h; }, key, typing, get replaying() { return replaying; }, get held() { return held; },
  // Borrow the keyboard for one page. Can be nested: only the outermost give() counts.
  async take(wc, tab) {
    depth++; await inOrder(async () => {
      if (held && (held.wc !== wc || held.caught.length || held.lost)) await back(); if (held) return;
      await quiet(600, 5000, wc.id); // typing in this very page: wait for a pause, two hands in one page get in each other's way
      const spot = typing(20000, wc.id) && await host.spot(wc, 'keep').catch(() => false), g = { wc, tab, spot, caught: [], missed: [], mine: new Map(), place: '', lost: false }; await chosen(wc).catch(() => {}); held = g; const r = await host.ui('keys', { tab }).catch(() => null); g.place = r?.place || 'none'; g.at = r?.wcId || 0; await wait(12); await inside(wc);
    });
  },
  give() { depth = Math.max(0, depth - 1); return !depth && held && (held.caught.length || held.lost) ? inOrder(() => depth ? undefined : back()) : Promise.resolve(); }, // nobody is waiting for it: keep it until the end of this step
  rest() { return inOrder(() => { if (depth || !held) return; const f = !held.wc.isDestroyed() && frameOf(held.wc); if (held.place !== 'glide' || !f || f === held.wc.mainFrame) return back(); }); }, // a step is done. Inside a frame, menus and the document's cursor would be lost by letting go, so there it waits for the first key the person presses
  // Between two strokes of a long piece: if the person is typing too, their letters go first. In Glide's own boxes a very short turn is enough; another page notices each time it loses the keyboard, so there it waits longer.
  async breathe(wc, tab) { if (!held || !(held.caught.length || held.lost)) return; const chat = held.place === 'glide' && !held.lost; await inOrder(back); await (chat ? quiet(110, 260) : quiet(350, 2500)); depth--; await Hands.take(wc, tab); },
  mine(p) { if (!held || p.type === 'keyDown') return; /* plain letters don't come by key() */ const k = `${p.type === 'keyUp' ? 'up' : 'down'}|${p.code || p.key}`; held.mine.set(k, (held.mine.get(k) || 0) + 1); },
  missed() { return held ? held.missed.splice(0).length : 0; }, // how many of the assistant's keys were stopped because the keyboard was somewhere else
  lost() { if (held) held.lost = true; }, // they clicked somewhere else in Glide themselves
  done() { depth = 0; return inOrder(back); },
};
module.exports = Hands;
