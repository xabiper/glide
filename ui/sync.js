'use strict';
/* ---------- your Glide account ----------
   Collects what you made in Glide, hands it to src/sync.js, and puts what comes back where it belongs, while everything stays open.
   Here is also the Account page in settings. How it is kept: see src/sync.js. How two computers come together: merge.js. */
const Sync = (() => {
  let st = null, busy = false, taking = false, again = false, timer = 0, last = 0, page = null, asking = null, fresh = false;
  const op = (o, a) => glide.sync(o, a).catch(() => null), on = () => !!st?.on && !st.again, web = u => typeof u === 'string' && /^https?:\/\//i.test(u) && u.length < 4000, pic = i => typeof i === 'string' && i.length < 3000 && /^(https?:|data:image\/)/.test(i) ? i : undefined, txt = (v, n = 300) => typeof v === 'string' ? v.slice(0, n) : '';
  const PART = { music: ['music', 'Music', 'Liked songs, albums and what you played'], marks: ['bookmark', 'Bookmarks and start page', 'Also the list of your Google accounts'], look: ['palette', 'Look and settings', 'Themes, spaces, sounds and Pepper mode'], notes: ['notebook-pen', 'Notes', 'What /notes wrote for you'], history: ['history', 'History', 'Pages you visited'] };
  // never leaves this computer: what the assistant may do here, and things that only fit this screen
  const HERE = new Set(['ai.mode', 'ai.custom', 'ai.terminal', 'ai.w', 'smooth.px', 'pepperWas', 'focusLast']), DEEP = new Set(['ai', 'notes', 'bg', 'smooth', 'cheats']);

  /* ---------- what is here ---------- */
  function collect({ s, lib, notes, hist }) {
    const set = {}; for (const [k, v] of Object.entries(s.settings)) if (!HERE.has(k) && v !== undefined) { if (DEEP.has(k) && v && typeof v === 'object') { for (const [j, x] of Object.entries(v)) if (!HERE.has(k + '.' + j) && x !== undefined) set[`s.${k}.${j}`] = x; } else set['s.' + k] = v; }
    const link = b => ({ k: b.url, title: txt(b.title), icon: pic(b.icon) }), songs = l => (l || []).filter(x => x && x.id && !x.own).map(x => ({ k: x.id, x: { ...x, id: undefined } })), keyed = (p, o) => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [p + k, v]));
    return JSON.parse(JSON.stringify({
      music: { vals: { shuffle: !!lib.shuffle, repeat: lib.repeat, similar: !!lib.similar, noads: !!lib.noads }, lists: { likes: songs(lib.likes), recent: songs(lib.recent).slice(0, 100), albums: (lib.albums || []).map(a => ({ k: a.id, name: a.name, at: a.at })), ...Object.fromEntries((lib.albums || []).map(a => ['al:' + a.id, songs(a.songs)])) } },
      marks: { vals: { ...keyed('z.', s.zaps), ...keyed('d.', s.dims) }, lists: { bookmarks: s.bookmarks.map(link), shortcuts: s.shortcuts.map(link), people: (s.accounts || []).map(a => ({ k: a.email, name: txt(a.name, 80), pic: pic(a.pic) })) } },
      look: { vals: set, lists: { spaces: s.spaces.map(x => ({ k: x.id, name: x.name, icon: x.icon, h: x.h, world: x.world })) } },
      notes: { vals: {}, lists: { notes: (notes || []).filter(r => r && r.id && (r.md || r.lines?.length)).map(({ id, tab: _t, session: _s, answer: _a, info: _i, ...r }) => ({ k: id, r })) } },
      history: { vals: {}, lists: { pages: (hist || []).filter(x => web(x.u)).slice(0, 1500).map(x => ({ k: x.u, t: txt(x.t), i: pic(x.i), n: x.n, l: x.l })) } },
    }));
  }
  const now = () => { const all = collect({ s: S, lib: Music.lib, notes: Notes.list, hist: HIST }); for (const k in PART) if (!st.parts[k]) delete all[k]; return all; };
  const plain = () => collect({ s: { ...DEFAULTS(), settings: DEFAULTS().settings, accounts: [], shortcuts: [{ url: Music.URL, title: 'Music' }, ...DEFAULTS().shortcuts] }, lib: { likes: [], albums: [], recent: [], repeat: 'off', similar: true }, notes: [], hist: [] });

  /* ---------- putting in what came back. It is checked again: a broken file must not break Glide ---------- */
  async function put(p) {
    const L = (part, n, most = 5000) => (Array.isArray(part.lists?.[n]) ? part.lists[n] : []).filter(x => x && typeof x.k === 'string').slice(0, most), c = S.settings, D = DEFAULTS();
    if (p.marks) {
      const mix = (list, was) => { const m = new Map(was.map(x => [x.url, x])); return list.filter(x => web(x.k) || x.k === Music.URL).map(x => Object.assign(m.get(x.k) || { url: x.k }, { title: txt(x.title), icon: pic(x.icon) || m.get(x.k)?.icon })); };
      S.bookmarks = mix(L(p.marks, 'bookmarks'), S.bookmarks); S.shortcuts = mix(L(p.marks, 'shortcuts', 60), S.shortcuts); S.accounts = L(p.marks, 'people', 30).filter(x => x.k.includes('@')).map(x => ({ email: txt(x.k, 200), name: txt(x.name, 80), pic: pic(x.pic) || '' }));
      const vals = (pre, ok) => Object.fromEntries(Object.entries(p.marks.vals || {}).filter(([k, v]) => k.startsWith(pre) && ok(v)).map(([k, v]) => [k.slice(2), v])); S.zaps = vals('z.', v => Array.isArray(v) && v.every(x => typeof x === 'string')); S.dims = vals('d.', v => ['number', 'boolean', 'object'].includes(typeof v)); paintShortcuts(); Accounts.paint();
    }
    if (p.look) {
      const v = p.look.vals || {}; if (typeof v['s.pepper'] === 'boolean') Pepper.turn(v['s.pepper'], true);
      for (const [k, x] of Object.entries(v)) { const [, a, b] = k.split('.'); if (!k.startsWith('s.') || HERE.has(b ? a + '.' + b : a) || a === 'pepper' || a === '__proto__' || b === '__proto__') continue; if (b) { if (!DEEP.has(a)) continue; const o = c[a] ||= {}; if (o[b] === undefined || typeof o[b] === typeof x) o[b] = x; } else { if (DEEP.has(a) || !(a in D.settings) || typeof D.settings[a] !== typeof x || Array.isArray(D.settings[a]) !== Array.isArray(x)) continue; if (a === 'engine' && !ENGINES[x] || a === 'theme' && !['system', 'light', 'dark'].includes(x) || a === 'closeFx' && !PageFX.kinds.includes(x)) continue; c[a] = typeof x === 'string' ? x.slice(0, 80) : x; } }
      const want = L(p.look, 'spaces', 9), ids = new Set(want.map(x => x.k)); let shape = false;
      for (const x of want) { let s = space(x.k); const o = { name: txt(x.name, 24) || 'Space', icon: SPACE_ICONS.includes(x.icon) ? x.icon : 'star', h: Number.isFinite(x.h) ? ((x.h % 360) + 360) % 360 : 220 }; if (WORLDS[x.world] && x.world !== WORLDS.secret) o.world = x.world; if (!s) { if (S.spaces.length >= 9) continue; s = { id: txt(x.k, 20), ...o, tabs: [], active: null }; S.spaces.push(s); track.append(buildSpace(s)); syncSpace(s); shape = true; continue; } if (s.name === o.name && s.icon === o.icon && s.h === o.h && s.world === (o.world || s.world)) continue; Object.assign(s, o); $('.space-h i', s.el).replaceWith(icon(s.icon)); $('.nm', s.el).textContent = s.name; shape = true; }
      for (const s of [...S.spaces]) if (!ids.has(s.id) && want.length && !s.tabs.length && S.spaces.length > 1) { deleteSpace(s); shape = true; } // a space with tabs in it is never taken away
      const at = new Map(want.map((x, i) => [x.k, i])), sorted = [...S.spaces].sort((a, b) => (at.get(a.id) ?? 99) - (at.get(b.id) ?? 99)); if (sorted.some((s, i) => s !== S.spaces[i])) { S.spaces.splice(0, S.spaces.length, ...sorted); for (const s of S.spaces) track.append(s.el); shape = true; }
      pushSettings(); if (shape) goSpace(S.cur, true); hue(); greet(); Glass.kick(); setTimeout(() => S.spaces.forEach(paintHl), 60);
    }
    if (p.music) {
      const l = Music.lib, songs = (n, was) => Merge.weave(L(p.music, n).filter(x => x.x && typeof x.x.t === 'string').map(x => ({ ...x.x, id: x.k, own: undefined })), was || [], x => x.own), v = p.music.vals || {};
      l.likes = songs('likes', l.likes); l.recent = songs('recent', l.recent).slice(0, 100); const had = new Map(l.albums.map(a => [a.id, a])); l.albums = L(p.music, 'albums', 500).map(a => Object.assign(had.get(a.k) || { id: a.k }, { name: txt(a.name, 60) || 'My album', at: +a.at || Date.now(), songs: songs('al:' + a.k, had.get(a.k)?.songs) }));
      for (const k of ['shuffle', 'similar', 'noads']) if (typeof v[k] === 'boolean') l[k] = v[k]; if (['off', 'all', 'one'].includes(v.repeat)) l.repeat = v.repeat; l.synced = true; Music.took();
    }
    if (p.notes) await Notes.took(L(p.notes, 'notes', 80).filter(x => x.r && typeof x.r === 'object' && typeof x.r.title === 'string').map(x => ({ ...x.r, lines: Array.isArray(x.r.lines) ? x.r.lines : [], id: x.k })));
    if (p.history) { const rest = HIST.filter(x => !web(x.u)); HIST = [...L(p.history, 'pages', 1500).filter(x => web(x.k) && Number.isFinite(x.l)).map(x => ({ u: x.k, t: txt(x.t), i: pic(x.i), n: x.n | 0 || 1, l: x.l })), ...rest].sort((a, b) => b.l - a.l); }
    S.synced = true; if (!$('#library').hidden) $('#library').refresh?.();
  }

  /* ---------- one round ---------- */
  async function go(o = {}) {
    if (!booted || PRIVATE || !on()) return null; if (busy) { again = true; return null; } clearTimeout(timer); busy = true; again = false; let r = null;
    try {
      const sent = now(), lost = { music: !!Music.lib.synced, marks: !!S.synced, look: !!S.synced, notes: !!S.synced && !!Notes.list.length }; r = await op('sync', { parts: sent, plain: plain(), marks: lost, only: !!o.only }); last = Date.now(); if (!r || r.error) return r;
      const here = now(), moved = !Merge.same(here, sent), end = moved ? Merge.parts(sent, here, r.parts) : r.parts; // you went on meanwhile: that counts too
      taking = true; try { if (!Merge.same(end, here) || !S.synced || !Music.lib.synced) await put(end); else { Music.write(); await Notes.write(); } await glide.save(JSON.parse(JSON.stringify(packed()))); if (end.history) await glide.saveHistory(HIST); } finally { taking = false; } await op('done', r.rev); kept = moved ? null : now(); if (moved) again = true; return r;
    } catch (e) { console.error('sync', e); return { error: 'google' }; } finally { busy = false; tellLine(); if (again) touch(3000); }
  }
  function touch(ms = 6000) { if (taking || !on() || PRIVATE) return; clearTimeout(timer); timer = setTimeout(async () => { if (busy) { again = true; return; } const p = Merge.same(now(), kept); if (p) return; const r = await go(); if (r?.error === 'offline') touch(6e4); }, ms); }
  let kept = null;
  const look = (ms = 45000) => { if (on() && !busy && document.visibilityState === 'visible' && Date.now() - last > ms) go(); }; addEventListener('focus', () => look()); setInterval(() => look(4 * 6e4), 3e4); addEventListener('online', () => look(5000));

  /* ---------- signing in and out ---------- */
  const WHY = { cancelled: 'You didn’t sign in. Nothing changed.', late: 'That took too long. Try again when you’re ready.', drive: 'Glide needs its own folder in your Drive to keep your things. Sign in again and leave that box checked.', keychain: 'This computer’s keychain is locked, so Glide can’t keep you signed in.', offline: 'No connection to Google. It goes on by itself when you’re back online.', full: 'Your Google storage is full, so new things stay on this computer.', again: 'Google wants you to sign in again.', old: 'Your account was used by a newer Glide. Update this one first.', big: 'There is too much in your account to load.', google: 'Google didn’t answer the way it should. Try again in a moment.' };
  const count = (n, w, many) => n ? `${n.toLocaleString()} ${n === 1 ? w : many || w + 's'}` : '', what = () => [count(Music.lib.likes.filter(x => !x.own).length, 'liked song'), count(Music.lib.albums.length, 'album'), count(S.bookmarks.length, 'bookmark'), count(Notes.list.length, 'note')].filter(Boolean);
  async function join() {
    fresh = false; const r = await op('signIn'); if (r?.error) { st = { ...st, waiting: false }; if (r.error !== 'cancelled') toast(WHY[r.error] || WHY.google, { ic: 'triangle-alert', ms: 7000 }); fill(); return r; } if (!r) return;
    st = r; Accounts.paint(); $('[data-key=sync] [aria-label=Dismiss]')?.click(); if (r.other) { asking = r; fill(); if ($('#prefs').hidden) prefs('Account'); return r; } return first();
  }
  async function first(only) { asking = null; fresh = true; fill(); const r = await go({ only }); if (r && !r.error) { const w = what(); toast(w.length ? `All here: ${w.join(', ')}` : 'You’re signed in. What you make from now on is saved', { ic: 'cloud-check', ms: 6000 }); if (!CALM && Pepper.on()) Petals.gust({ left: 0, top: 0, width: innerWidth, height: innerHeight }, 90); } fill(); return r; }
  async function leave(erase) { clearTimeout(timer); const who = st?.who?.name || 'your account'; if (erase) { const r = await op('erase'); if (r?.error) { toast(WHY[r.error] || WHY.google, { ic: 'triangle-alert', ms: 6000 }); return fill(); } st = r || st; } else st = await op('signOut') || st; kept = null; delete S.synced; delete Music.lib.synced; save(); Music.write(); Accounts.paint(); fill(); toast(erase ? 'Erased from Google. Your things are still on this computer' : `Signed out of ${who}. Your things are still on this computer`, { ic: erase ? 'trash-2' : 'log-out', ms: 5000 }); }

  /* ---------- the Account page ---------- */
  const G = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>');
  const google = (t, f) => h('button.gbtn', { onclick: f }, h('img', { src: G, alt: '', width: 18, height: 18 }), t);
  const ago = at => { const s = (Date.now() - at) / 1000; return !at ? 'Not saved yet' : s < 70 ? 'Saved just now' : s < 3600 ? `Saved ${Math.round(s / 60)} min ago` : new Date(at).toDateString() === new Date().toDateString() ? `Saved at ${new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : `Saved on ${new Date(at).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}`; };
  const status = () => { const e = st.error && st.error !== 'cancelled' ? st.error : '', b = busy || st.phase === 'busy'; return h('p.ac-st' + (e ? '.bad' : b ? '.busy' : ''), { role: 'status' }, icon(b ? 'refresh-cw' : e === 'offline' ? 'cloud-off' : e ? 'triangle-alert' : 'cloud-check'), h('span', {}, b ? 'Saving…' : e ? WHY[e] || WHY.google : ago(st.at))); };
  function rows(line) {
    if (asking) return [h('div.ac-hero', {}, Accounts.face(st.who), h('h3', {}, `Hi, ${st.who.name || st.who.email}`), h('p', {}, 'Someone else’s things are on this computer. Should they go into your account too?'), h('div.ac-two', {}, h('button.btn', { onclick: () => first(false) }, 'Yes, add them'), h('button.btn.pri', { onclick: () => first(true) }, 'No, only mine')), h('small', {}, 'With “only mine”, what’s here makes room for what’s in your account.'))];
    if (st.waiting) return [h('div.ac-hero', {}, h('span.ac-ring', {}, h('img', { src: G, alt: '', width: 26, height: 26 })), h('h3', {}, 'Finish in your browser'), h('p', {}, 'Google opened in a new tab. Pick your account there, and come back here.'), h('button.btn', { onclick: () => op('cancel') }, 'Cancel'))];
    if (!st.on) return [h('div.ac-hero', {}, h('span.ac-pcs', {}, icon('laptop'), icon('cloud'), icon('laptop')), h('h3', {}, 'Your Glide, on every computer'), h('p', {}, 'Sign in and your music, bookmarks, themes and notes are there, wherever you open Glide.'), google('Continue with Google', join), h('small', {}, 'It’s kept in a private folder in your own Google Drive. Passwords, tabs and incognito are never part of it.'))];
    let sure = 0; return [h('div.ac-me', {}, Accounts.face(st.who), h('div', {}, h('b', {}, st.who.name || st.who.email), h('small', {}, st.who.email), status()), st.again ? google('Sign in again', join) : h('button.btn', { onclick: () => go().then(fill), disabled: busy }, 'Sync now')),
      ...Object.entries(PART).map(([k, [ic, t, s]]) => line(h('span.ac-t', {}, icon(ic), t), s, h('button.sw' + (st.parts[k] ? '.on' : ''), { role: 'switch', 'aria-label': t, 'aria-checked': String(!!st.parts[k]), onclick: async e => { const b = e.currentTarget, v = !st.parts[k]; b.classList.toggle('on', v); b.setAttribute('aria-checked', String(v)); st = await op('use', { part: k, on: v }) || st; kept = null; if (v) go(); } }))),
      h('div.ac-end', {}, h('button.btn', { onclick: () => leave(false) }, 'Sign out'), h('button.btn.fl', { onclick: e => { if (!sure++) { e.currentTarget.textContent = 'Erase it for all your computers?'; return; } e.currentTarget.disabled = true; e.currentTarget.textContent = 'Erasing…'; leave(true); } }, 'Erase from Google…'))];
  }
  function tellLine() { const p = page?.isConnected && $('.ac-st', page), b = page?.isConnected && $('.ac-me > .btn', page); if (p && st.on) p.replaceWith(status()); if (b) b.disabled = busy; }
  let draw = null; function fill() { if (!page?.isConnected) return; page.replaceChildren(...rows(draw)); }
  return {
    get ready() { return !!st?.ready && !PRIVATE; }, get me() { return st?.on && !PRIVATE ? st.who : null; }, get state() { return st; }, get busy() { return busy; }, touch, go, join, first, leave, what,
    async begin() { if (PRIVATE) return; st = await op('state'); if (!glide.test) setTimeout(() => look(0), 2500); },
    on(v) { const was = st; st = v; if (!v) return; if (page?.isConnected && !(asking && v.on)) { if (was?.waiting !== v.waiting || was?.on !== v.on || was?.again !== v.again) fill(); else tellLine(); } if (was?.on !== v.on) Accounts.paint(); if (v.again && !was?.again) toast('Google wants you to sign in to Glide again', { ic: 'cloud-off', ms: 8000, key: 'sync', action: ['Sign in', join] }); },
    page(line) { draw = line; page = h('div.ac'); queueMicrotask(fill); page.append(...rows(line)); return [page]; },
    async now() { const r = await go(); toast(r?.error ? WHY[r.error] || WHY.google : 'Everything is saved', { ic: r?.error ? 'cloud-off' : 'cloud-check' }); return r; },
    // for the assistant. Signing in, signing out and erasing are the person's own to do
    async tool({ do: what, part, on: yes }) {
      if (!this.ready) return { error: PRIVATE ? 'Not in incognito.' : 'Glide accounts are not available in this copy.' }; const tell = () => JSON.stringify({ signed_in: on(), who: st.who?.name, sign_in_again: !!st.again, last_saved: ago(st.at), problem: st.error ? WHY[st.error] : '', synced: Object.keys(PART).filter(k => st.parts[k]), off: Object.keys(PART).filter(k => !st.parts[k]) });
      if (what === 'open') { prefs('Account'); return 'Opened. Signing in, signing out and erasing they do themselves there.'; } if (what === 'status') return tell(); if (!on()) return { error: 'They are not signed in. Open the page with do: open, so they can.' };
      if (what === 'sync') { const r = await go(); return r?.error ? { error: WHY[r.error] || WHY.google } : tell(); } if (what === 'part') { if (!PART[part]) return { error: 'Which part? ' + Object.keys(PART).join(', ') }; st = await op('use', { part, on: !!yes }) || st; kept = null; if (yes) go(); fill(); return tell(); } return { error: 'Unknown.' };
    },
    row() { const w = st.who; return h('button.li.ac-row', { onclick: () => { hidePop(); prefs('Account'); } }, st.on ? Accounts.face(w) : icon('cloud'), h('span.t', {}, h('b', {}, st.on ? w.name || w.email : 'Your Glide account'), h('small', {}, st.on ? (st.again ? 'Sign in again' : ago(st.at)) : 'Your things on every computer')), icon('arrow-right')); },
  };
})();
