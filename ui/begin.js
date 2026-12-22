'use strict';
/* ---------- begin ---------- */
(async () => {
  INFO = await glide.load(); const d = DEFAULTS(), s = INFO.state; S = s && Array.isArray(s.spaces) && s.spaces.length ? { ...d, ...s, settings: { ...d.settings, ...s.settings } } : d; if (!S.look37) { S.look37 = true; if (S.settings.look === 'Brave') S.settings.look = 'Glide'; } HIST = INFO.history || []; downloads = S.downloads || [];
  for (const sp of S.spaces) { track.append(buildSpace(sp)); sp.tabs = sp.tabs.map(o => { const t = makeTab({ ...o, space: sp.id }); t.last = Date.now(); T.set(t.id, t); return t.id; }); if (sp.split && !(T.has(sp.split.a) && T.has(sp.split.b))) sp.split = null; if (!T.has(sp.active)) sp.active = null; syncSpace(sp); }
  if (!space()) S.cur = S.spaces[0].id; document.documentElement.style.setProperty('--sw', S.sideW + 'px'); pushSettings(); if (S.collapsed) { document.body.classList.add('collapsed'); glide.trafficLights(false); }
  glide.update().then(Update.on);
  greet(); paintShortcuts(); Accounts.paint(); for (const t of visible()) if (t.url) ensureView(t); track.classList.add('live'); goSpace(S.cur, true); paintAll(); booted = true; if (!PRIVATE) { await Assist.begin(); await Notes.start(); }
  for (const u of INFO.urls || []) openTab(u); const wait = PRIVATE ? ($('#intro').remove(), 0) : intro();
  anim($('.start-in'), [{ opacity: 0, transform: 'translateY(-48%)' }, { opacity: 1, transform: 'translateY(-54%)' }], 900, SOFT, { delay: wait, fill: 'backwards' }); $$('.space.space').forEach(e => $$('.tab,.newtab,.space-h', e).forEach((x, i) => anim(x, [{ opacity: 0, transform: 'translateX(-18px)' }, { opacity: 1, transform: 'none' }], 560, SOFT, { delay: wait + i * 26, fill: 'backwards' }))); if (S.aiOpen) Assist.toggle(true); focusPage(); setTimeout(() => S.spaces.forEach(paintHl), 50); Focus.start(); Sound.hint(); if (!PRIVATE && S.ver !== INFO.version) { if (INFO.state && !glide.test) setTimeout(() => toast(`Glide is updated to ${INFO.version}`, { ic: 'sparkles', ms: 6000 }), wait + 900); S.ver = INFO.version; save(); } setTimeout(Sound.warm, 4000);
})();
