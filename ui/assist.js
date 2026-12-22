'use strict';
/* The assistant: a panel on the right that chats and works the browser. The thinking and the rules live in src/assistant.js; this is what you see. */

// Markdown to elements. Everything goes in as text, so nothing the model or a page writes can become code.
function md(src) {
  const out = [], L = src.replace(/\r/g, '').split('\n'); let i = 0;
  const inline = s => { const n = []; const re = /`([^`]+)`|\*\*([^*]+?)\*\*|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>)\]]+[^\s<>)\].,;:!?'"])|(?<![\w*])[*_]([^*_\n]+?)[*_](?![\w*])/g; let at = 0, m;
    while ((m = re.exec(s))) { if (m.index > at) n.push(s.slice(at, m.index)); at = re.lastIndex; if (m[1]) n.push(h('code', {}, m[1])); else if (m[2]) n.push(h('b', {}, ...inline(m[2]))); else if (m[3] || m[5]) { const u = m[4] || m[5]; n.push(h('a', { 'data-tip': pretty(u).slice(0, 80), onclick: e => openTab(u, { how: MOD(e) ? 'background' : 'foreground' }) }, m[3] || pretty(u).slice(0, 60))); } else n.push(h('em', {}, m[6])); }
    if (at < s.length) n.push(s.slice(at)); return n; };
  const item = /^(\s*)([-*•]|\d+[.)])\s+(.*)$/, cells = r => r.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
  while (i < L.length) {
    const l = L[i]; let m;
    if (!l.trim()) { i++; continue; }
    if (/^\s*```/.test(l)) { const c = []; i++; while (i < L.length && !/^\s*```/.test(L[i])) c.push(L[i++]); i++; const t = c.join('\n'); out.push(h('div.codeb', {}, h('pre', {}, t), h('button.ib', { 'aria-label': 'Copy', onclick: () => { glide.copy(t); toast('Copied', { ic: 'check', ms: 1200 }); } }, icon('copy').firstChild))); continue; }
    if ((m = l.match(/^#{1,6}\s+(.*)/))) { out.push(h('h4', {}, ...inline(m[1]))); i++; continue; }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { out.push(h('hr')); i++; continue; }
    if (/\|/.test(l) && /^\s*\|?\s*:?-{2,}/.test(L[i + 1] || '')) { const head = cells(l), rows = []; i += 2; while (i < L.length && /\|/.test(L[i])) rows.push(cells(L[i++])); out.push(h('div.tablew', {}, h('table', {}, h('tr', {}, head.map(c => h('th', {}, ...inline(c)))), rows.map(r => h('tr', {}, r.map(c => h('td', {}, ...inline(c)))))))); continue; }
    if (item.test(l)) { const stack = []; let root = null; while (i < L.length && (m = L[i].match(item))) { const d = m[1].length, ord = /\d/.test(m[2]); while (stack.length && stack.at(-1).d > d) stack.pop(); if (!stack.length || stack.at(-1).d < d) { const li = stack.at(-1)?.el.lastElementChild, el = h(ord ? 'ol' : 'ul'); if (ord) el.start = parseInt(m[2], 10); li ? li.append(el) : root ??= el; stack.push({ d, el }); } stack.at(-1).el.append(h('li', {}, ...inline(m[3]))); i++; while (i < L.length && /^\s{2,}\S/.test(L[i]) && !item.test(L[i])) stack.at(-1).el.lastElementChild.append(' ', ...inline(L[i++].trim())); } out.push(root); continue; }
    if (/^\s*>/.test(l)) { const c = []; while (i < L.length && /^\s*>/.test(L[i])) c.push(L[i++].replace(/^\s*>\s?/, '')); out.push(h('blockquote', {}, ...inline(c.join(' ')))); continue; }
    const c = [l]; i++; while (i < L.length && L[i].trim() && !/^\s*(```|#{1,6}\s|>)/.test(L[i]) && !item.test(L[i])) c.push(L[i++]); out.push(h('p', {}, ...c.flatMap((x, k) => k ? [h('br'), ...inline(x)] : inline(x))));
  }
  return out;
}

// The Glide mark, alive: strokes that drift when idle and spin up while it works.
class Mark {
  constructor(size) { this.el = h('canvas.mark', { width: size * 2, height: size * 2, style: { width: size + 'px', height: size + 'px' } }); this.s = size * 2; this.v = .12; this.want = .12; this.a = 0; this.P = []; const R = this.R = size > 50 ? 6 : 3; for (let r = 0; r < R; r++) for (let i = 0; i < (r ? r * 6 : 1); i++) this.P.push([(r + .35) / R, i / (r * 6 || 1) * 6.283 + r * .5]); }
  busy(on) { this.want = on ? 1 : .12; this.run(); }
  run() { if (this.raf) return; let last = performance.now(); const f = now => { this.raf = 0; if (!this.el.isConnected || document.hidden || CALM) { this.draw(); return; } const dt = Math.min(.05, (now - last) / 1000); last = now; this.v += (this.want - this.v) * Math.min(1, dt * 3); this.a += dt * this.v * 3.2; this.draw(); if (this.want > .5 || this.v > .14 || $('#ai').matches(':hover')) this.raf = requestAnimationFrame(f); }; this.raf = requestAnimationFrame(f); }
  draw() { const c = this.el.getContext('2d'), s = this.s, R = s * .43; c.clearRect(0, 0, s, s); c.strokeStyle = getComputedStyle(this.el).color; c.lineCap = 'round'; for (const [k, a0] of this.P) { const w = Math.sin(this.a * 1.7 + k * 5) * .5 + .5, a = a0 + this.a * (1.35 - k * .8), r = R * k * (1 + .07 * this.v * w), th = a + 1.25 - k * .5 + this.v * .25, l = s * (.13 / this.R) * (1.15 - k * .55) * (1 + this.v * .5 * w), x = s / 2 + Math.cos(a) * r, y = s / 2 + Math.sin(a) * r; c.globalAlpha = .3 + (1 - k) * .7; c.lineWidth = s * (.105 / this.R) * (1.1 - k * .55); c.beginPath(); c.moveTo(x - Math.cos(th) * l, y - Math.sin(th) * l); c.lineTo(x + Math.cos(th) * l, y + Math.sin(th) * l); c.stroke(); } }
}

const Assist = (() => {
  if (PRIVATE) { $('#ai').remove(); $('#b-ai').remove(); return { toggle: () => toast('The assistant isn’t available in private windows', { ic: 'eye-off' }), on() {}, ask() {}, call: async () => ({ error: 'private' }), begin() {} }; }
  const el = $('#ai'), log = $('#ai-log'), inp = $('#ai-in'), chips = $('#ai-files'), go = $('#ai-go');
  let open = false, chats = [], chat = null, busy = false, turn = null, files = [], queue = [], usage = null, stick = true, info = { found: true, memory: [] }, ready = false;
  const mark = new Mark(24), big = new Mark(92), cfg = () => S.settings.ai, op = (o, a) => glide.assist(o, a); $('#ai-mark').append(mark.el);
  const store = debounce(() => op('saveChats', chats.slice(0, 60)), 700);
  const bottom = () => { if (stick) log.scrollTop = log.scrollHeight; };
  log.addEventListener('scroll', () => { stick = log.scrollHeight - log.scrollTop - log.clientHeight < 60; }); log.addEventListener('wheel', e => { if (e.deltaY < 0) stick = false; });

  /* ---- open and close ---- */
  function toggle(v = !open) {
    if (v === open) { if (v) inp.focus(); return; } open = v; $('#b-ai').classList.toggle('on', v); S.aiOpen = v; save();
    if (v) { el.hidden = false; if (!chat) fresh(); mark.run(); big.run(); anim(el, [{ transform: 'translateX(105%)' }, { transform: 'none' }], 460).onfinish = () => { if (open) document.body.classList.add('ai'); bottom(); }; inp.focus(); if (!ready) { ready = true; op('info').then(i => { info = i; if (!i.found) setup(); }); } }
    else { document.body.classList.remove('ai'); hidePop(); anim(el, [{ transform: 'none' }, { transform: 'translateX(105%)' }], 340).onfinish = () => { if (!open) el.hidden = true; }; focusPage(); }
  }
  $('#ai-grip').addEventListener('pointerdown', e => drag(e, ev => { cfg().w = clamp(innerWidth - ev.clientX, 320, Math.min(720, innerWidth - 480)); width(); }, save));
  const width = () => document.documentElement.style.setProperty('--aw', (cfg().w || 392) + 'px');

  /* ---- chats ---- */
  function fresh() { if (busy) stop(); op('reset'); chat = { id: uid(), title: '', at: Date.now(), session: null, items: [] }; turn = null; queue = []; files = []; paintFiles(); paint(); inp.focus(); }
  function load(c) { if (busy) stop(); op('reset'); chat = c; turn = null; queue = []; paint(); stick = true; bottom(); inp.focus(); }
  function list(e) { const row = c => h('div.li', { onclick: ev => { if (!ev.target.closest('.ib')) { hidePop(); load(c); } } }, h('div.tx', {}, h('b', {}, c.title || 'New chat'), h('span', {}, new Date(c.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }))), h('button.ib', { 'aria-label': 'Delete chat', onclick: ev => { chats.splice(chats.indexOf(c), 1); store(); ev.currentTarget.parentElement.remove(); if (c === chat) fresh(); } }, icon('trash-2').firstChild)); pop(e.currentTarget, h('h4.pop-t', {}, 'Chats'), ...(chats.length ? chats.map(row) : [h('p.empty', {}, 'Your chats show up here.')])); }

  /* ---- drawing ---- */
  function ideas() { const t = target(), here = !isStart(t); return [...(here ? [['scan-text', 'Sum up this page'], ['list', 'What are the most important things here?']] : [['globe', 'Open Gmail']]), ['wand-sparkles', 'Sort my tabs into spaces'], ['search', 'Find me the best sites to learn guitar'], ...(here ? [] : [['bell', 'Remind me to stretch in 30 minutes']])].slice(0, 4); }
  function paint() {
    log.replaceChildren(); $('#ai-title').textContent = chat.title || 'Assistant';
    if (!chat.items.length) { log.append(h('div.ai-empty', {}, big.el, h('h2', {}, 'What can I do for you?'), h('p', {}, 'I can open sites, find things, read pages, fill things in and tidy your tabs. Drop in photos or files too.'), h('div.ideas', {}, ideas().map(([ic, t], i) => { const b = h('button', { onclick: () => ask(t) }, icon(ic), t); anim(b, [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], 480, SOFT, { delay: 90 + i * 45, fill: 'backwards' }); return b; })), h('small', {}, 'Uses your own Claude account. Pages it reads and files you add are sent to Claude.'))); big.run(); return; }
    for (const m of chat.items) log.append(m.role === 'user' ? userEl(m) : aiEl(m)); bottom();
  }
  const userEl = m => h('div.me', {}, m.files?.length ? h('div.mf', {}, m.files.map(f => f.thumb ? h('img', { src: f.thumb, alt: f.name }) : h('span', {}, icon('file-text'), f.name))) : null, m.text && h('div.bub', {}, m.text));
  function aiEl(m) { const e = h('div.it'); m.el = e; m.parts.forEach(p => partEl(m, p)); if (m.error) e.append(errEl(m)); foldSteps(m); return e; }
  function partEl(m, p) {
    if (p.t === 'text') { p.el = h('div.md', {}, ...md(p.text)); m.el.append(p.el); }
    if (p.t === 'step') { let g = m.el.lastElementChild; if (!g?.classList.contains('steps')) m.el.append(g = h('div.steps', {}, h('button.fold', { onclick: () => g.classList.toggle('shut') }, h('span'), icon('chevron-down')), h('div.sl2'))); p.el = h('div.st'); $('.sl2', g).append(p.el); paintStep(p); }
    if (p.t === 'sites') m.el.append(h('div.sites', {}, p.sites.map((s, i) => { const b = h('button', { 'data-tip': pretty(s.url).slice(0, 80), onclick: e => openTab(s.url, { how: MOD(e) ? 'background' : 'foreground' }), onauxclick: e => { if (e.button === 1) openTab(s.url, { how: 'background' }); } }, fav(HIST.find(x => hostOf(x.u) === hostOf(s.url))?.i || '', hostOf(s.url)), h('div', {}, h('b', {}, s.title), h('span', {}, s.why), h('small', {}, hostOf(s.url)))); if (busy) anim(b, [{ opacity: 0, transform: 'translateY(14px) scale(.97)' }, { opacity: 1, transform: 'none' }], 480, SPRING, { delay: i * 55, fill: 'backwards' }); return b; })));
    if (p.t === 'ask') { p.el = askEl(p); m.el.append(p.el); }
  }
  const NOW = { Opened: 'Opening', Went: 'Going', Read: 'Reading', Clicked: 'Clicking', Typed: 'Typing', Searched: 'Searching', Sorted: 'Sorting', Closed: 'Closing', Made: 'Making', Looked: 'Looking', Ran: 'Running', Scrolled: 'Scrolling', Pressed: 'Pressing', Switched: 'Switching', Bookmarked: 'Bookmarking', Removed: 'Removing' };
  const paintStep = p => { p.el.className = 'st ' + p.state; p.el.replaceChildren(icon(p.state === 'bad' ? 'x' : p.icon), h('span', { 'data-tip': p.tip || null }, p.state === 'on' ? p.text.replace(/^\w+/, w => NOW[w] || w) : p.text)); };
  function foldSteps(m) { for (const g of $$('.steps', m.el)) { const n = $$('.st', g).length; if (n > 2) { g.classList.add('shut', 'many'); $('.fold span', g).textContent = n + ' steps'; } } }
  function askEl(p) {
    if (p.state !== 'on') return h('div.asked', {}, icon(p.state === 'yes' ? 'check' : 'x'), h('span', {}, (p.state === 'yes' ? 'You allowed: ' : 'You said no: ') + p.title));
    const done = (ok, always) => op('answer', { id: p.id, ok, always }); const c = h('div.askc', {}, h('b', {}, p.title), p.detail && (p.mono ? h('pre', {}, p.detail) : h('p', {}, p.detail)), h('div.r', {}, h('button.btn.pri', { onclick: () => done(true) }, p.yes), h('button.btn', { onclick: () => done(false) }, 'No')), p.remember && h('button.link', { onclick: () => done(true, true) }, `Yes, and don’t ask again for this on ${p.host} in this chat`)); anim(c, [{ opacity: 0, transform: 'translateY(14px) scale(.96)' }, { opacity: 1, transform: 'none' }], 460, SPRING); return c;
  }
  function errEl(m) { if (m.error === 'signin') return h('div.askc', {}, h('b', {}, 'Claude needs you to sign in'), h('p', {}, WIN ? 'Open PowerShell, type claude, press Enter and sign in. Then try again here.' : 'Open the Terminal app, type claude, press Return and sign in. Then try again here.')); return h('div.asked.bad', {}, icon('triangle-alert'), h('span', {}, m.error)); }
  function setup() { log.replaceChildren(h('div.ai-empty', {}, big.el, h('h2', {}, 'One thing to install'), h('p', {}, 'The assistant thinks with Claude, using your own Claude account. Install Claude Code on this computer, open it once to sign in, then come back.'), h('div.r', {}, h('button.btn.pri', { onclick: () => openTab('https://claude.com/product/claude-code') }, 'Get Claude Code'), h('button.btn', { onclick: async () => { info = await op('info'); if (info.found) paint(); else toast('Still can’t find it', { ic: 'search' }); } }, 'Check again')))); big.run(); }

  /* ---- files ---- */
  const b64 = async blob => { const u = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
  async function addFile(f) {
    if (files.length >= 10) return toast('Up to 10 files at once', { ic: 'paperclip' }); const name = f.name || 'Pasted';
    try {
      if (/^image\/(png|jpe?g|gif|webp|bmp|avif|svg)/.test(f.type)) { const b = await createImageBitmap(f), k = Math.min(1, 1568 / Math.max(b.width, b.height)), draw = (m, q, type) => { const c = document.createElement('canvas'), z = Math.min(1, m / Math.max(b.width, b.height)); c.width = Math.max(1, b.width * z); c.height = Math.max(1, b.height * z); const x = c.getContext('2d'); if (type === 'image/jpeg') { x.fillStyle = 'white'; x.fillRect(0, 0, c.width, c.height); } x.drawImage(b, 0, 0, c.width, c.height); return c.toDataURL(type, q); }; let d = draw(1568, .9, /png/.test(f.type) && k === 1 ? 'image/png' : 'image/jpeg'); if (d.length > 4e6) d = draw(1568, .85, 'image/jpeg'); add({ name, kind: 'image', thumb: draw(220, .8, 'image/jpeg'), block: { type: 'image', source: { type: 'base64', media_type: d.slice(5, d.indexOf(';')), data: d.split(',')[1] } } }); }
      else if (f.type === 'application/pdf' || /\.pdf$/i.test(name)) { if (f.size > 20e6) return toast('That PDF is over 20 MB', { ic: 'triangle-alert' }); add({ name, kind: 'pdf', block: { type: 'document', title: name.slice(0, 200), source: { type: 'base64', media_type: 'application/pdf', data: await b64(f) } } }); }
      else { const t = f.size < 4e6 ? await f.text() : null; if (t === null || t.includes('\0') || /\uFFFD{3}/.test(t.slice(0, 4000))) return toast(`Can’t read ${name}. Photos, PDFs and text files work.`, { ic: 'triangle-alert', ms: 4500 }); if (t.length > 4e5) return toast(`${name} is too long to read in one go`, { ic: 'triangle-alert' }); add({ name, kind: 'text', block: { type: 'text', text: `<file name="${name.replace(/"/g, "'")}">\n${t}\n</file>` } }); }
    } catch { toast(`Can’t open ${name}`, { ic: 'triangle-alert' }); }
  }
  const add = f => { files.push(f); paintFiles(); inp.focus(); };
  function paintFiles() { chips.replaceChildren(...files.map(f => { const c = h('div.fc', { 'data-tip': f.name }, f.thumb ? h('img', { src: f.thumb, alt: f.name }) : h('span', {}, icon(f.kind === 'page' ? 'app-window' : 'file-text'), h('b', {}, f.name)), h('button', { 'aria-label': 'Remove ' + f.name, onclick: () => { files.splice(files.indexOf(f), 1); anim(c, [{ opacity: 1 }, { opacity: 0, scale: .7 }], 140).onfinish = paintFiles; } }, icon('x'))); if (!f.seen) { f.seen = true; anim(c, [{ opacity: 0, scale: .6 }, { opacity: 1, scale: 1 }], 420, SPRING); } return c; })); sync(); }
  const picker = h('input', { type: 'file', multiple: true, onchange: () => { [...picker.files].forEach(addFile); picker.value = ''; } });
  inp.addEventListener('paste', e => { const f = [...e.clipboardData.files]; if (f.length) { e.preventDefault(); f.forEach(addFile); return; } const t = e.clipboardData.getData('text/plain'); if (t.length > 4000) { e.preventDefault(); addFile(new File([t], 'Pasted text', { type: 'text/plain' })); } });
  let depth = 0; const isFiles = e => e.dataTransfer?.types.includes('Files');
  addEventListener('dragenter', e => { if (isFiles(e)) { e.preventDefault(); if (el.contains(e.target)) { depth++; el.classList.add('drop'); } } }); addEventListener('dragleave', e => { if (el.contains(e.target) && --depth <= 0) { depth = 0; el.classList.remove('drop'); } }); addEventListener('dragover', e => { if (isFiles(e)) { e.preventDefault(); e.dataTransfer.dropEffect = el.contains(e.target) ? 'copy' : 'none'; } }); addEventListener('drop', e => { if (!isFiles(e)) return; e.preventDefault(); depth = 0; el.classList.remove('drop'); if (el.contains(e.target)) [...e.dataTransfer.files].forEach(addFile); });

  /* ---- plus menu ---- */
  function plus(e) {
    const it = (ic, t, s, f) => h('button.pi', { onclick: () => { hidePop(); f(); } }, icon(ic), h('span', {}, t, s && h('small', {}, s))), a = cfg(), sw = h('button.sw' + (a.terminal ? '.on' : ''), { role: 'switch', 'aria-label': 'Terminal', onclick: () => { a.terminal = !a.terminal; sw.classList.toggle('on', a.terminal); save(); } }), page = !isStart(target());
    pop(e.currentTarget, it('paperclip', 'Photos or files', 'Or drop them here, or paste', () => picker.click()), page && it('camera', 'Picture of this page', null, async () => { const t = target(), s = await glide.capture(t.wcId, 1400); if (s) add({ name: t.title || 'Page', kind: 'image', thumb: s, block: { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: s.split(',')[1] } } }); }), page && it('app-window', 'This page', target().title?.slice(0, 40), () => { const t = target(); add({ name: t.title || hostOf(t.url), kind: 'page', block: { type: 'text', text: `(The person attached the tab ${t.id}, ${t.url}. Read it with read_page.)` } }); }), it('brain', 'What it remembers', null, memories), h('hr'),
      h('div.line', {}, icon('terminal'), h('span', {}, 'Terminal', h('small', { style: { display: 'block' } }, 'It asks before every command')), sw), h('div.line.thinkl', {}, seg(['Quick', 'Balanced', 'Deep'], a.model, n => { a.model = n; save(); sync(); })), h('small.note', {}, 'Deep is smartest and uses the most of your Claude plan.'));
  }
  async function memories() { info = await op('info'); const l = info.memory, box = h('div'); const fill = () => box.replaceChildren(...(l.length ? l.map(m => h('div.li', {}, h('div.tx', {}, h('span.wrap', {}, m)), h('button.ib', { 'aria-label': 'Forget', onclick: () => { l.splice(l.indexOf(m), 1); op('memory', l); fill(); } }, icon('x').firstChild))) : [h('p.empty', {}, 'Nothing yet. Tell it something like “remember I’m in 8th grade”.')])); fill(); pop($('#ai-plus'), h('h4.pop-t', {}, 'What it remembers'), box); }

  /* ---- sending ---- */
  const sync = () => { go.classList.toggle('stop', busy && !inp.value.trim() && !files.length); go.disabled = !busy && !inp.value.trim() && !files.length; setIcon(go, busy && !inp.value.trim() && !files.length ? 'square' : 'arrow-up'); go.setAttribute('aria-label', go.classList.contains('stop') ? 'Stop' : 'Send'); inp.style.height = '0px'; inp.style.height = Math.min(180, inp.scrollHeight) + 'px'; $('#ai-mode').textContent = cfg().model + (cfg().terminal ? ', terminal on' : '') + (usage != null ? ` · ${Math.round(usage * 100)}% of weekly Claude used` : ''); };
  function setBusy(v) { busy = v; mark.busy(v); big.busy(v); el.classList.toggle('busy', v); if (!v) { document.body.classList.remove('acting'); $('#aicur').classList.remove('on'); } sync(); }
  function ask(text) { toggle(true); inp.value = ''; submit(text, []); }
  function submit(text, fs) {
    text = text.trim(); if (!text && !fs.length) return; if (busy) { queue.push([text, fs]); toast('It’ll get that next', { ic: 'clock', ms: 1600 }); return; }
    if (!chat.items.length) { log.replaceChildren(); chat.title = (text || fs[0].name).slice(0, 60); $('#ai-title').textContent = chat.title; } if (!chats.includes(chat)) chats.unshift(chat);
    const old = chat.items.filter(m => m.role === 'user').map(m => m.text).join('\n'), first = !chat.items.length, u = { role: 'user', text, files: fs.map(f => ({ name: f.name, thumb: f.thumb })) }, ue = userEl(u); chat.items.push(u); log.append(ue); anim(ue, [{ opacity: 0, transform: 'translateY(22px) scale(.95)' }, { opacity: 1, transform: 'none' }], 440, SPRING);
    turn = { role: 'ai', parts: [] }; chat.items.push(turn); log.append(aiEl(turn)); turn.el.append(turn.wait = h('div.think', {}, h('b'), h('b'), h('b'))); stick = true; bottom(); setBusy(true);
    const t = target(), ctx = `\n\n<now time="${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}" space="${space().name}">${isStart(t) ? 'They are on the start page.' : `Looking at tab ${t.id}: ${(t.title || '').slice(0, 120)} ${t.url.slice(0, 400)}`}</now>`;
    op('send', { text: (text || 'Take a look at this.') + ctx, blocks: fs.map(f => f.block), model: cfg().model, terminal: cfg().terminal, session: chat.session, name: S.settings.name || INFO.user, fresh: first, history: old }).then(ok => { if (!ok && busy && turn && !turn.parts.length) { chat.items.splice(-2); setBusy(false); turn = null; if (!chat.items.length) { chats.splice(chats.indexOf(chat), 1); chat.title = ''; } } }).catch(() => finish({ error: 'Something went wrong starting it.' })); chat.at = Date.now(); store();
  }
  const stop = () => { queue = []; op('stop'); };
  go.onclick = () => { if (go.classList.contains('stop')) return stop(); const t = inp.value, f = files; inp.value = ''; files = []; paintFiles(); submit(t, f); };
  inp.addEventListener('input', sync); inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (inp.value.trim() || files.length) go.click(); } if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); if (!popEl.hidden) hidePop(); else if (busy) stop(); else toggle(false); } });
  $('#ai-plus').onclick = e => popEl.hidden || popFor !== e.currentTarget ? plus(e) : hidePop(); $('#ai-new').onclick = fresh; $('#ai-chats').onclick = list; $('#ai-x').onclick = () => toggle(false); $('#b-ai').onclick = () => toggle(); $('#ai-mode').onclick = () => plus({ currentTarget: $('#ai-plus') });

  /* ---- what comes back ---- */
  let raf = 0; const flow = () => { raf = 0; let more = false; for (const p of turn?.parts || []) if (p.t === 'text' && p.shown < p.text.length) { p.shown = Math.min(p.text.length, p.shown + Math.max(2, Math.ceil((p.text.length - p.shown) / 14))); p.el.replaceChildren(...md(p.text.slice(0, p.shown))); more ||= p.shown < p.text.length; } bottom(); if (more) raf = requestAnimationFrame(flow); };
  const thinking = v => { if (!turn) return; turn.wait?.remove(); turn.wait = null; if (v) { turn.el.append(turn.wait = h('div.think', {}, h('b'), h('b'), h('b'))); bottom(); } };
  function finish(m) {
    if (!turn) return setBusy(false); thinking(false); cancelAnimationFrame(raf); raf = 0; for (const p of turn.parts) { if (p.t === 'text') { p.shown = p.text.length; p.el.replaceChildren(...md(p.text)); } if (p.t === 'step' && p.state === 'on') { p.state = m.error || m.stopped ? 'bad' : 'ok'; paintStep(p); } }
    if (m.error) { turn.error = m.error; turn.el.append(errEl(turn)); } else if (m.stopped) { turn.error = 'Stopped'; turn.el.append(errEl(turn)); } foldSteps(turn); turn = null; setBusy(false); chat.at = Date.now(); store(); bottom(); if (!open) toast('The assistant is done', { ic: 'sparkles', action: ['Show', () => toggle(true)] });
    if (queue.length) { const q = queue.shift(); submit(...q); }
  }
  function on(m) {
    if (m.k === 'usage') { usage = m.week; return sync(); } if (m.k === 'reminder') return toast(m.text, { ic: 'bell', ms: 20000, action: ['OK', () => {}] }); if (m.k === 'setup') { setBusy(false); turn = null; if (chats[0] === chat) chats.shift(); chat.items = []; return setup(); }
    if (m.k === 'session') { chat.session = m.session; return store(); } if (!turn) return; const push = p => { thinking(false); turn.parts.push(p); partEl(turn, p); return p; };
    if (m.k === 'text') { let p = turn.parts.at(-1); if (p?.t !== 'text' || turn.cut) { p = push({ t: 'text', text: '', shown: 0 }); turn.cut = false; } p.text += m.text; if (!raf) raf = requestAnimationFrame(flow); }
    if (m.k === 'block') { if (m.kind === 'text') turn.cut = true; else thinking(true); }
    if (m.k === 'step') { let p = turn.parts.find(x => x.t === 'step' && x.id === m.id); if (!p) { p = push({ t: 'step', id: m.id, icon: m.icon, text: m.text, tip: m.tip, state: 'on' }); anim(p.el, [{ opacity: 0, transform: 'translateX(-10px)' }, { opacity: 1, transform: 'none' }], 360); } else { Object.assign(p, { state: m.state, icon: m.icon || p.icon, text: m.text || p.text }); paintStep(p); if (m.state !== 'on') thinking(true); } document.body.classList.add('acting'); bottom(); }
    if (m.k === 'sites') push({ t: 'sites', sites: m.sites }); if (m.k === 'ask') { push({ t: 'ask', state: 'on', ...m }); stick = true; if (!open) toggle(true); }
    if (m.k === 'asked') { const p = turn.parts.find(x => x.t === 'ask' && x.id === m.id); if (p) { p.state = m.ok ? 'yes' : 'no'; const n = askEl(p); p.el.replaceWith(n); p.el = n; } }
    if (m.k === 'done') return finish(m); bottom();
  }

  /* ---- what it can do to the browser, asked for by src/assistant.js ---- */
  const tab = id => id ? T.get(id) : target(), none = { error: 'No tab with that id. Use tabs_list.' }, desc = t => ({ id: t.id, title: t.title || '', url: t.url || '(start page)', ...(t.pinned ? { pinned: true } : {}), ...(t === active() ? { looking_at: true } : {}) });
  const until = async (f, ms = 12000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const v = f(); if (v) return v; await new Promise(r => setTimeout(r, 80)); } return null; };
  const snapAll = () => ({ sp: S.spaces.map(s => [s.id, [...s.tabs], s.active, s.split]), t: [...T.values()].map(t => [t.id, t.space, t.pinned]) });
  function putBack(z) { for (const [id, sp, pin] of z.t) { const t = T.get(id); if (t && space(sp)) { t.space = sp; t.pinned = pin; } } for (const [id, tabs, act, split] of z.sp) { const s = space(id); if (!s) continue; const keep = tabs.filter(x => T.get(x)?.space === id); s.tabs = [...keep, ...s.tabs.filter(x => !keep.includes(x) && T.get(x)?.space === id)]; s.active = s.tabs.includes(act) ? act : s.tabs[0] || null; s.split = split; } for (const s of S.spaces) syncSpace(s); paintAll(); save(); }
  const DO = {
    tabs: () => ({ spaces: S.spaces.map(s => ({ id: s.id, name: s.name, ...(s.id === S.cur ? { current: true } : {}), tabs: s.tabs.map(id => desc(T.get(id))) })) }),
    hosts: () => [...new Set([...HIST.map(x => hostOf(x.u)), ...S.bookmarks.map(b => hostOf(b.url)), ...S.shortcuts.map(b => hostOf(b.url)), ...[...T.values()].map(t => hostOf(t.url))].filter(Boolean))],
    async page({ tab: id, front }) { const t = tab(id); if (!t) return id ? none : { error: 'The person is on the start page. Open something first.' }; if (isStart(t)) return { error: 'That tab is on the start page. Use go_to or open_tab.' }; if (front && t !== peek && !visible().includes(t)) activate(t); if (!t.wv) ensureView(t); const ok = await until(() => t.ready && t.wcId); return ok ? { wcId: t.wcId, tab: t.id } : { error: 'The page is taking too long to load.' }; },
    open({ url, background, space: sp }) { if (sp && !space(sp)) return { error: 'No space with that id.' }; const t = openTab(url, { how: background || sp && sp !== S.cur ? 'quiet' : 'foreground', sp: sp || S.cur }); return { tab: t.id }; },
    go({ tab: id, url }) { const t = tab(id); if (id && !t) return none; if (!t) return { tab: openTab(url).id }; navigate(t, url); return { tab: t.id }; },
    front({ tab: id }) { const t = T.get(id); if (!t) return none; activate(t); return 'Done.'; },
    close({ tabs }) { const l = tabs.map(id => T.get(id)).filter(Boolean); for (const t of l) closeTab(t); if (l.length) toast(`Closed ${l.length} tab${l.length > 1 ? 's' : ''}`, { ic: 'x', ms: 7000, action: ['Undo', () => { for (let i = 0; i < l.length; i++) reopen(); }] }); return `Closed ${l.length}.`; },
    organise({ moves }) { const z = snapAll(), bad = []; let n = 0; for (const m of moves) { const t = T.get(m.tab), to = m.space ? space(m.space) : t && space(t.space); if (!t || !to) { bad.push(m.tab); continue; } const from = space(t.space); if (from.split && [from.split.a, from.split.b].includes(t.id)) from.split = null; from.tabs.splice(from.tabs.indexOf(t.id), 1); if (from !== to && from.active === t.id) from.active = from.tabs[0] || null; t.space = to.id; if (m.pinned !== undefined && t.url) t.pinned = !!m.pinned; to.tabs.push(t.id); to.active ||= t.id; n++; }
      for (const s of S.spaces) { s.tabs = [...s.tabs.filter(x => T.get(x).pinned), ...s.tabs.filter(x => !T.get(x).pinned)]; syncSpace(s); } paintAll(); save(); if (n) toast(`Sorted ${n} tabs`, { ic: 'wand-sparkles', ms: 9000, action: ['Undo', () => putBack(z)] }); return `Moved ${n}.` + (bad.length ? ` Not found: ${bad.join(', ')}` : ''); },
    space({ name, icon: ic, hue }) { if (S.spaces.length >= 9) return { error: 'There are already 9 spaces, which is the most.' }; const s = { id: uid(), name: String(name).slice(0, 24), icon: SPACE_ICONS.includes(ic) ? ic : 'star', h: Number.isFinite(hue) ? ((hue % 360) + 360) % 360 : Math.round((space().h + 97) % 360), tabs: [], active: null }; S.spaces.push(s); track.append(buildSpace(s)); syncSpace(s); paintDots(); save(); return { id: s.id }; },
    history({ query }) { const w = String(query).toLowerCase().split(/\s+/).filter(Boolean), ok = (u, t) => w.every(x => (u + ' ' + t).toLowerCase().includes(x)), H = HIST.filter(x => ok(x.u, x.t || '')).slice(0, 40), B = S.bookmarks.filter(b => ok(b.url, b.title || '')).slice(0, 40); return `Visited:\n${H.map(x => `${new Date(x.l).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })} | ${x.t || ''} | ${x.u}`).join('\n') || '(nothing)'}\n\nBookmarks:\n${B.map(b => `${b.title || ''} | ${b.url}`).join('\n') || '(nothing)'}`; },
    bookmark({ url, title, remove }) { const b = bookmarked(url); if (remove) { if (!b) return 'There was no bookmark for that.'; const i = S.bookmarks.indexOf(b); S.bookmarks.splice(i, 1); save(); toast('Bookmark removed', { ic: 'bookmark', action: ['Undo', () => { S.bookmarks.splice(i, 0, b); save(); }] }); return 'Removed.'; } if (b) { if (title) b.title = title; } else S.bookmarks.unshift({ url, title: title || pretty(url), icon: HIST.find(x => hostOf(x.u) === hostOf(url))?.i || '' }); save(); return 'Saved.'; },
    async point({ tab: id, x, y }) { const t = tab(id), c = $('#aicur'); if (!t?.view) return 0; const r = t.view.getBoundingClientRect(), s = stage.getBoundingClientRect(); c.classList.add('on'); c.style.transform = `translate(${r.left - s.left + x}px,${r.top - s.top + y}px)`; await new Promise(k => setTimeout(k, CALM ? 0 : 430)); anim(c.lastElementChild, [{ scale: .3, opacity: .9 }, { scale: 2.4, opacity: 0 }], 520, 'ease-out'); return 1; },
  };
  const call = async (name, args) => { try { return await DO[name](args || {}); } catch (e) { return { error: String(e.message || e) }; } };
  async function begin() { S.settings.ai = { model: 'Balanced', terminal: false, w: 392, ...S.settings.ai }; width(); chats = (await op('loadChats')) || []; for (const c of chats) for (const m of c.items) for (const p of m.parts || []) { if (p.t === 'ask' && p.state === 'on') p.state = 'no'; if (p.t === 'step' && p.state === 'on') p.state = 'bad'; } sync(); }
  return { toggle, on, ask, call, begin, get open() { return open; }, get busy() { return busy; }, get chat() { return chat; }, addFile };
})();
