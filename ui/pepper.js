'use strict';
/* ---------- Pepper mode ----------
   One switch that puts all of Glide in blossom: its own night garden behind the new tab, pages that close as white petals, tabs that open on a gust of them, flowers on the window. Turning it off brings back what you had. */
const Pepper = (() => {
  const on = () => typeof S !== 'undefined' && !!S && !PRIVATE && S.settings.pepper === true;
  let row = 0, warm = false, tied = null;
  const dress = () => { const b = document.body.classList, y = on(); b.toggle('pepper', y); if (y && !warm) { warm = true; Petals.ready(); tie(); } if (y) b.toggle('grown', space().tabs.length * 37 > innerHeight - 400); }; // a long list of tabs: the branch steps back
  // a garland for each window that can scroll: tied to its corner from the outside, and only there while the window is
  const TIE = ['prefs', 'library', 'pop', 'vault', 'notes'], tie = () => { if (tied) return; tied = TIE.map(id => { const w = $('#' + id), g = h('i.garl.' + id, { 'aria-hidden': 'true' }); w.style.anchorName = '--g-' + id; g.style.cssText = `position-anchor:--g-${id};${id === 'library' ? 'bottom:anchor(bottom);left:anchor(left)' : 'top:anchor(top);right:anchor(right)'};z-index:${(+getComputedStyle(w).zIndex || 41) + 1}`; document.body.append(g); const see = () => g.classList.toggle('up', !w.hidden && w.offsetWidth > 0 && !w.classList.contains('full') && !w.classList.contains('held')); new MutationObserver(see).observe(w, { attributes: true, attributeFilter: ['hidden', 'class', 'style'] }); see(); return see; }); };
  // the opening rose for the assistant, small and only when it is first wanted
  let buds = null; const rose = () => { if (!buds) { buds = []; for (let i = 0; i < 44; i += 2) { const m = new Image(); m.src = `media/rose/${String(Math.min(43, i + (i > 20))).padStart(2, '0')}.webp`; m.decode().then(() => createImageBitmap(m, { resizeWidth: 330, resizeHeight: 330, resizeQuality: 'high' })).then(b => { buds[i / 2] = b; }).catch(() => {}); } } return buds; };
  const middle = el => { const r = el?.getBoundingClientRect(); return r && r.width && r.right > 0 && r.top < innerHeight ? r : null; };
  return {
    on, dress, rose,
    turn(yes, quiet) {
      if (PRIVATE) return false; const c = S.settings; if (on() === !!yes) return on();
      if (yes) { c.pepperWas = c.closeFx; c.closeFx = 'Petals'; World.tooSlow = false; } else { if (c.closeFx === 'Petals') c.closeFx = PageFX.kinds.includes(c.pepperWas) ? c.pepperWas : 'Shatter'; delete c.pepperWas; }
      c.pepper = !!yes; dress(); pushSettings(); hue(); save(); if (yes && !quiet) Petals.gust({ left: 0, top: 0, width: innerWidth, height: innerHeight }, 150); return on();
    },
    // a tab opened: petals blow in from the left, and the new tab page appears behind them
    opened(t) {
      if (on()) dress(); if (!on() || CALM) return; Petals.gust(stage.getBoundingClientRect(), isStart(t) ? 110 : 60);
      if (isStart(t)) { start.classList.remove('arrive', 'bloom'); void start.offsetWidth; start.classList.add('bloom'); clearTimeout(row); row = setTimeout(() => start.classList.remove('bloom'), 1300); }
      requestAnimationFrame(() => { const r = middle(t?.el); if (r) Petals.puff(r.left + 12, r.top + r.height / 2, 60, 7); });
    },
    // its row in the sidebar goes the same way as the page
    closed(el) { if (on()) setTimeout(dress, 400); if (!on() || CALM) return; const r = middle(el); if (r) Petals.puff(r.left + 6, r.top + r.height / 2, r.width * .8, 13); },
    toggle() { const now = this.turn(!on()); toast(now ? 'Pepper mode is on' : 'Pepper mode is off', { ic: 'flower-2', ms: 1800 }); },
  };
})();
