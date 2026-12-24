'use strict';
// Reaches the frames inside a page. Word, OneNote and Excel keep their whole editor in a frame from another site, and Google Docs listens for keys
// in a hidden one. Stays connected only while the assistant is busy. Everything it runs sits in its own isolated world, like assist-page.js.
const PAGE = require('./assist-page'), wait = ms => new Promise(r => setTimeout(r, ms)), open = new Map(); // wc.id -> connection
const soon = (p, ms = 4000) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error('The page did not answer.')), ms); })]).finally(() => clearTimeout(t)); };

async function connect(wc) {
  const had = open.get(wc.id); if (had && had.dbg.isAttached()) return had;
  const dbg = wc.debugger, C = { wc, dbg, mine: false, kids: new Map(), worlds: new Map(), nums: new Map() };
  if (!dbg.isAttached()) { try { dbg.attach('1.3'); C.mine = true; } catch { return null; } } // its developer tools are open: the page itself still works, its frames don't
  C.send = (m, q = {}, s) => soon(dbg.sendCommand(m, q, s || undefined));
  const auto = s => C.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true }, s).catch(() => {});
  C.hear = (_e, m, q, s) => { if (m === 'Target.attachedToTarget') { if (q.targetInfo.type !== 'iframe') return; C.kids.set(q.sessionId, { frame: q.targetInfo.targetId, parent: s || '' }); auto(q.sessionId); } if (m === 'Target.detachedFromTarget') C.kids.delete(q.sessionId); };
  dbg.on('message', C.hear); C.gone = () => open.delete(wc.id); dbg.once('detach', C.gone); wc.once('destroyed', C.gone); open.set(wc.id, C); await auto(); await wait(60); return C;
}
function close(id) { for (const [k, C] of [...open]) if (id === undefined || k === id) { open.delete(k); try { if (!C.mine && C.dbg.isAttached()) C.dbg.sendCommand('Emulation.setFocusEmulationEnabled', { enabled: false }).catch(() => {}); C.dbg.off('message', C.hear); C.dbg.off('detach', C.gone); if (C.mine && C.dbg.isAttached()) C.dbg.detach(); } catch { /* already gone */ } } }

// Every frame below the page: where it is on the page, how big, and a way to run the page helper in it. The page itself is not in the list.
async function list(wc) {
  const C = await connect(wc); if (!C) return []; const out = [];
  const walk = async (session, depth) => {
    let t; try { t = (await C.send('Page.getFrameTree', {}, session)).frameTree; } catch { return; }
    const each = async (node, holder) => { if (holder !== null) out.push(make(C, node.frame, session, await place(C, node.frame.id, holder))); for (const c of node.childFrames || []) await each(c, session); }; // holder: the connection that can see this frame's box
    await each(t, session ? C.kids.get(session).parent : null);
    if (depth < 4) for (const [s, k] of [...C.kids]) if (k.parent === session) await walk(s, depth + 1);
  };
  await walk('', 0); return out;
}
// Boxes are counted from the top frame of their own process, so inside a frame from another site that one's own place is added.
async function place(C, id, session) {
  try { const { backendNodeId } = await C.send('DOM.getFrameOwner', { frameId: id }, session), q = (await C.send('DOM.getBoxModel', { backendNodeId }, session)).model.content, at = session ? C.kids.get(session)?.at || { x: 0, y: 0 } : { x: 0, y: 0 }; return { x: q[0] + at.x, y: q[1] + at.y, w: q[2] - q[0], h: q[5] - q[1], ok: true, node: backendNodeId, holder: session }; } catch { return { x: 0, y: 0, w: 0, h: 0, ok: false }; } // not drawn at all
}
function make(C, f, session, box) {
  for (const k of C.kids.values()) if (k.frame === f.id) k.at = { x: box.x, y: box.y };
  if (!C.nums.has(f.id)) C.nums.set(f.id, C.nums.size + 1);
  const o = { id: f.id, n: C.nums.get(f.id), url: f.url + (f.urlFragment || ''), session, x: box.x, y: box.y, w: box.w, h: box.h, drawn: box.ok && box.w > 1 && box.h > 1 };
  o.run = async code => {
    for (let go = 0; ; go++) {
      let ctx = C.worlds.get(f.id); if (!ctx) { ctx = (await C.send('Page.createIsolatedWorld', { frameId: f.id, worldName: 'glide-assist' }, session)).executionContextId; C.worlds.set(f.id, ctx); }
      try { const r = await C.send('Runtime.evaluate', { expression: `${PAGE};__glide.${code}`, contextId: ctx, awaitPromise: true, returnByValue: true, userGesture: true }, session); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description?.split('\n')[0] || 'That did not work in the frame.'); return r.result.value; }
      catch (e) { if (!go && /context/i.test(e.message)) { C.worlds.delete(f.id); continue; } throw e; } // it loaded another page since
    }
  };
  // Scrolls the page around the frame until a point in the frame is on screen.
  o.bring = async y => { if (!box.ok) return; try { const { object } = await C.send('DOM.resolveNode', { backendNodeId: box.node }, box.holder); await C.send('Runtime.callFunctionOn', { objectId: object.objectId, arguments: [{ value: y }], functionDeclaration: `function (y) { const at = this.getBoundingClientRect().top + y; if (at > 70 && at < innerHeight - 70) return; let d = at - innerHeight / 2; for (let p = this.parentElement; p && Math.abs(d) > 4; p = p.parentElement) if (p.scrollHeight > p.clientHeight + 8 && (p === document.scrollingElement || /auto|scroll|overlay/.test(getComputedStyle(p).overflowY))) { const was = p.scrollTop; p.scrollTo({ top: was + d, behavior: 'instant' }); d -= p.scrollTop - was; } }` }, box.holder); } catch { /* stays where it is */ } const b = await place(C, f.id, box.holder); if (b.ok) { o.x = b.x; o.y = b.y; } };
  return o;
}
// Every place on the page that takes files, also hidden ones: many sites hide theirs behind a nice button.
const TAKES = `(()=>{const l=[],walk=r=>{for(const e of r.querySelectorAll('*')){if(e.tagName==='INPUT'&&e.type==='file'&&!e.disabled)l.push(e);if(e.shadowRoot)walk(e.shadowRoot)}};walk(document);return l})()`;
async function inputs(wc) {
  const C = await connect(wc); if (!C) return { C: null, l: [] }; const top = (await C.send('Page.getFrameTree')).frameTree.frame, l = [];
  for (const f of [{ id: top.id, session: '' }, ...await list(wc)]) try {
    const { executionContextId: contextId } = await C.send('Page.createIsolatedWorld', { frameId: f.id, worldName: 'glide-assist' }, f.session), { result } = await C.send('Runtime.evaluate', { expression: TAKES, contextId }, f.session), { result: props } = await C.send('Runtime.getProperties', { objectId: result.objectId, ownProperties: true }, f.session);
    for (const p of props) if (/^\d+$/.test(p.name) && p.value?.objectId) { const r = await C.send('Runtime.callFunctionOn', { objectId: p.value.objectId, returnByValue: true, functionDeclaration: `function(){const r=this.getBoundingClientRect(),t=this.closest('label')||(this.id&&document.querySelector('label[for="'+CSS.escape(this.id)+'"]'));return{accept:this.accept,many:this.multiple,label:(this.getAttribute('aria-label')||t?.innerText||this.name||'').trim().slice(0,80),seen:r.width>1&&r.height>1}}` }, f.session); l.push({ ...r.result.value, objectId: p.value.objectId, session: f.session }); }
  } catch { /* that frame went away */ }
  return { C, l };
}
// The page and everything in it behaves as if it had the person's attention, so its menus stay open and its boxes take text while they do something else.
const awake = C => Promise.all(['', ...C.kids.keys()].map(s => C.send('Emulation.setFocusEmulationEnabled', { enabled: true }, s).catch(() => {})));
module.exports = { connect, close, list, inputs, awake };
