'use strict';
/* Browser games, for the auto optimizer. Finds the game on a page (also inside a frame from another site), measures how smoothly it runs, and tells it that the screen is less sharp than it is,
   so it draws fewer pixels. Only the game's own picture changes; text and buttons stay crisp. What gets which sharpness is decided in ui/games.js. */
const { webFrameMain } = require('electron');
const want = new Map(), known = new Map(); // wcId -> sharpness for the page it shows, shell id -> { 'host/path': sharpness }
const num = (v, a, b) => Number.isFinite(+v) ? Math.min(b, Math.max(a, +v)) : 0, keyOf = u => { try { const l = new URL(u); return l.host.replace(/^www\./, '') + l.pathname.replace(/\/(index\.html?)?$/, ''); } catch { return ''; } };
const within = (p, ms) => Promise.race([p.catch(() => null), new Promise(r => setTimeout(() => r(null), ms))]);

// These run in the page itself. Whatever comes back is only ever used as numbers.
const LOOK = `(()=>{const W=innerWidth,H=innerHeight;if(document.visibilityState!=='visible'||W<200||H<140)return null;let a=0,b=null;for(const c of document.querySelectorAll('canvas')){const r=c.getBoundingClientRect(),s=Math.max(0,Math.min(r.right,W)-Math.max(r.left,0))*Math.max(0,Math.min(r.bottom,H)-Math.max(r.top,0));if(s>a&&getComputedStyle(c).visibility!=='hidden'){a=s;b=[c.width,c.height,r.width,r.height]}}const d=Object.getOwnPropertyDescriptor(window,'devicePixelRatio'),o=d&&d.get&&d.get.glide;return{W,H,a,b,real:o?o.get.call(window):devicePixelRatio}})()`;
const RATE = `new Promise(done=>{const R=window.requestAnimationFrame,own=R.bind(window);let k=0,n=0,z=0,over=0;const w=f=>{k++;return own(f)},end=v=>{if(over)return;over=1;if(window.requestAnimationFrame===w)window.requestAnimationFrame=R;done(v)};window.requestAnimationFrame=w;const s=t=>{if(over)return;z=z||t;n++;if(t-z<1300)own(s);else end([(n-1)/(t-z)*1000,k/n])};own(s);setTimeout(()=>end(n>2?[n/3.5,k/n]:null),3500)})`;
const SET = r => `(()=>{const d=Object.getOwnPropertyDescriptor(window,'devicePixelRatio');if(!d||!d.configurable||!d.get)return;const b=d.get.glide||d,r=${+r || 0};if(!r&&b===d)return;if(r){const g=()=>Math.min(r,b.get.call(window));g.glide=b;Object.defineProperty(window,'devicePixelRatio',{get:g,set(){},configurable:true,enumerable:true})}else Object.defineProperty(window,'devicePixelRatio',b);dispatchEvent(new Event('resize'))})()`;

const frames = wc => { try { return wc.mainFrame.framesInSubtree.slice(0, 24); } catch { return []; } };
async function find(wc) { // the biggest picture that is drawn by a program, if it fills a good part of the page
  const l = frames(wc), seen = await Promise.all(l.map(f => within(f.executeJavaScript(LOOK), 1500))), top = seen[0]; if (!top) return null; const page = num(top.W, 1, 2e4) * num(top.H, 1, 2e4); let best = null;
  seen.forEach((s, i) => { if (s?.b && num(s.a, 0, 4e8) > page * .28 && (!best || s.a > best.s.a)) best = { f: l[i], s }; }); return best;
}
const shape = s => ({ w: num(s.b[0], 0, 2e4), h: num(s.b[1], 0, 2e4), cw: num(s.b[2], 0, 2e4), ch: num(s.b[3], 0, 2e4) });
async function look(wc) { const g = await find(wc); if (!g) return null; const r = await within(g.f.executeJavaScript(RATE), 5000); if (!Array.isArray(r)) return null; return { ...shape(g.s), real: num(g.s.real, .25, 8), fps: Math.round(num(r[0], 0, 480)), turns: num(r[1], 0, 50) }; }
async function px(wc, r) { // while it runs. Some games look at the sharpness only when they start, then nothing changes here
  r = r ? num(r, .5, 4) : 0; const g = await find(wc); if (!g) return null; if (r) want.set(wc.id, r); else want.delete(wc.id); await Promise.all(frames(wc).map(f => within(f.executeJavaScript(SET(r)), 800))); await new Promise(d => setTimeout(d, 500)); const b = await within(g.f.executeJavaScript(LOOK), 1500); if (!b?.b) return null;
  const x = shape(g.s), y = shape(b); return { changed: Math.abs(x.w * x.h - y.w * y.h) > x.w * x.h * .02, moved: Math.abs(x.cw - y.cw) > 3 || Math.abs(x.ch - y.ch) > 3 };
}
function meet(wc, shell) { // from its very first moment, for games that were too heavy before
  wc.on('did-frame-navigate', (_e, url, _c, _s, main, pid, rid) => { if (main) { const r = known.get(shell)?.[keyOf(url)]; if (r) want.set(wc.id, r); else want.delete(wc.id); } const r = want.get(wc.id); if (r) try { webFrameMain.fromId(pid, rid)?.executeJavaScript(SET(r)).catch(() => {}); } catch { /* it went away */ } });
  wc.once('destroyed', () => want.delete(wc.id));
}
function learn(shell, m) { const o = Object.create(null); if (m && typeof m === 'object') for (const [k, v] of Object.entries(m).slice(0, 200)) if (num(v, 0, 4)) o[k] = num(v, .5, 4); known.set(shell, o); }
module.exports = { look, px, meet, learn, keyOf, gone: id => known.delete(id) };
