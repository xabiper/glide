'use strict';
// Code that runs inside a web page (sent as a string), plus the dust effect that plays on top of it.
const PageTools = {
  // Resolves with { sel, x, y, w, h } once the person clicks something, or null if they stop.
  zapPick: `new Promise(done => {
    window.__glideZapStop?.();
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;border-radius:7px;border:2px solid #ff4d3d;background:rgba(255,77,61,.14);transition:all .16s cubic-bezier(.2,.9,.3,1);left:0;top:0;width:0;height:0;opacity:0';
    document.documentElement.append(box);
    let el = null;
    const ok = e => e && e.nodeType === 1 && e !== document.body && e !== document.documentElement && e !== box && e.localName !== 'glide-page';
    const show = () => { if (!el) return; const r = el.getBoundingClientRect(); Object.assign(box.style, { left: r.left - 3 + 'px', top: r.top - 3 + 'px', width: r.width + 6 + 'px', height: r.height + 6 + 'px', opacity: 1 }); };
    const move = e => { let t = document.elementFromPoint(e.clientX, e.clientY); while (ok(t) && t.parentElement && ok(t.parentElement) && t.getBoundingClientRect().height < 12) t = t.parentElement; if (ok(t) && t !== el) { el = t; show(); } };
    const stop = v => { for (const k of ['mousemove','click','mousedown','mouseup','pointerdown','pointerup','keydown','scroll']) removeEventListener(k, H[k], true); box.remove(); delete window.__glideZapStop; done(v); };
    const path = e => {
      const parts = [];
      for (let n = e; ok(n); n = n.parentElement) {
        if (n.id && !/\\d{3,}/.test(n.id) && document.querySelectorAll('#' + CSS.escape(n.id)).length === 1) { parts.unshift('#' + CSS.escape(n.id)); break; }
        const same = n.parentElement ? [...n.parentElement.children].filter(c => c.tagName === n.tagName) : [n];
        parts.unshift(CSS.escape(n.localName) + (same.length > 1 ? ':nth-of-type(' + (same.indexOf(n) + 1) + ')' : ''));
      }
      return (parts[0][0] === '#' ? '' : 'body > ') + parts.join(' > ');
    };
    const eat = e => { e.preventDefault(); e.stopImmediatePropagation(); };
    const H = { mousemove: move, scroll: show, mousedown: eat, mouseup: eat, pointerdown: eat, pointerup: eat,
      click: e => { eat(e); if (!e.isTrusted) return; move(e); if (!el) return; const r = el.getBoundingClientRect(), out = { sel: path(el), x: r.left, y: r.top, w: r.width, h: r.height, vw: innerWidth, vh: innerHeight }; box.style.display = 'none'; requestAnimationFrame(() => requestAnimationFrame(() => stop(out))); },
      keydown: e => { if (e.key === 'Escape') { eat(e); stop(null); } } };
    for (const k in H) addEventListener(k, H[k], true);
    window.__glideZapStop = () => stop(null);
  })`,
  zapStop: 'window.__glideZapStop?.()',

  reader: () => `(() => {
    const ID = 'glide-reader-host', old = document.getElementById(ID);
    if (old) { old.animate([{opacity:1},{opacity:0,transform:'translateY(20px)'}],{duration:220,easing:'ease-in'}).onfinish = () => old.remove(); document.documentElement.style.overflow = old.dataset.o || ''; return 'off'; }
    const Readability = (() => { const module = {}; ${READABILITY_SRC}; return Readability; })();
    let art; try { art = new Readability(document.cloneNode(true), { serializer: e => e }).parse(); } catch (e) { return 'fail'; }
    if (!art || !art.content || (art.textContent || '').trim().length < 280) return 'none';
    const host = document.createElement('div'); host.id = ID; host.style.cssText = 'position:fixed;inset:0;z-index:2147483646';
    const root = host.attachShadow({ mode: 'closed' }), css = new CSSStyleSheet();
    css.replaceSync(\`:host{all:initial}*{box-sizing:border-box}.s{position:absolute;inset:0;overflow:auto;background:#fbfaf7;color:#24211c;font:var(--fs,19px)/1.62 "New York",ui-serif,Georgia,serif;-webkit-font-smoothing:antialiased}.a{max-width:39em;margin:0 auto;padding:72px 28px 120px}h1{font:680 2em/1.14 "New York",ui-serif,Georgia,serif;letter-spacing:-.02em;margin:0 0 .4em;text-wrap:balance}.m{font:500 14px/1.4 system-ui;opacity:.6;margin-bottom:2.4em}img,video,svg,iframe{max-width:100%;height:auto;border-radius:8px}figure{margin:1.6em 0}figcaption{font:13px/1.45 system-ui;opacity:.6;margin-top:.6em}a{color:inherit;text-decoration-color:#c2703d;text-underline-offset:3px}p{margin:0 0 1.15em}h2,h3{line-height:1.25;margin:1.8em 0 .5em}pre{overflow:auto;background:#8881;padding:14px;border-radius:8px;font-size:.78em}blockquote{margin:1.4em 0;padding-left:1.2em;border-left:3px solid #c2703d;opacity:.85}table{display:block;overflow:auto;font-size:.85em;border-collapse:collapse}td,th{padding:.35em .7em;border:1px solid #8883}.p{position:fixed;left:0;top:0;height:3px;width:100%;background:#c2703d;transform-origin:0 0;transform:scaleX(0)}.z{position:fixed;right:18px;bottom:18px;display:flex;border-radius:11px;overflow:hidden;background:#8882;backdrop-filter:blur(20px)}.z button{all:unset;padding:9px 14px;font:600 14px system-ui;cursor:pointer;color:#24211c}.z button:hover{background:#8883}@media(prefers-color-scheme:dark){.s{background:#1b1a18;color:#e6e1d8}.z button{color:#e6e1d8}}\`);
    root.adoptedStyleSheets = [css];
    const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
    const s = mk('div', 's'), a = mk('div', 'a'), bar = mk('div', 'p'), z = mk('div', 'z'); let fs = 19;
    const mins = Math.max(1, Math.round((art.textContent || '').split(/\\s+/).length / 230));
    a.append(mk('h1', '', art.title), mk('div', 'm', [art.byline, art.siteName || location.host, mins + ' min read'].filter(Boolean).join('  ·  ')), art.content);
    for (const [t, d] of [['A−', -1.5], ['A+', 1.5]]) { const b = mk('button', '', t); b.onclick = () => { fs = Math.min(30, Math.max(14, fs + d)); s.style.setProperty('--fs', fs + 'px'); }; z.append(b); }
    s.onscroll = () => bar.style.transform = 'scaleX(' + s.scrollTop / Math.max(1, s.scrollHeight - s.clientHeight) + ')';
    s.append(a); root.append(s, bar, z);
    host.dataset.o = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden';
    document.documentElement.append(host);
    host.animate([{opacity:0},{opacity:1}],{duration:220}); a.animate([{transform:'translateY(36px)',opacity:0},{transform:'none',opacity:1}],{duration:600,easing:'cubic-bezier(.2,.9,.2,1)'});
    return 'on';
  })()`,

  pip: `(async () => { if (document.pictureInPictureElement) { await document.exitPictureInPicture(); return 'off'; }
    const v = [...document.querySelectorAll('video')].filter(v => v.readyState > 0).sort((a, b) => (!b.paused - !a.paused) || b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0];
    if (!v) return 'none'; v.disablePictureInPicture = false; try { await v.requestPictureInPicture(); return 'on'; } catch { return 'fail'; } })()`,
  toggleMedia: `(() => { const m = [...document.querySelectorAll('video,audio')], live = m.filter(x => !x.paused && !x.muted);
    if (live.length) { window.__glidePaused = live; live.forEach(x => x.pause()); return false; }
    const back = (window.__glidePaused || []).filter(x => x.isConnected); (back.length ? back : m.slice(0, 1)).forEach(x => x.play()); return true; })()`,

  // what is playing: name, artist, picture, and how far along
  mediaInfo: `(() => { const l = [...document.querySelectorAll('video,audio')], m = l.find(x => !x.paused && !x.muted) || (window.__glidePaused || []).find(x => x.isConnected) || l.find(x => x.currentTime > 0); if (!m) return null; const d = navigator.mediaSession?.metadata; let a = d?.artwork?.length ? [...d.artwork].at(-1).src : m.poster || ''; try { a = a ? new URL(a, location.href).href : ''; } catch { a = ''; }
    return { title: String(d?.title || '').slice(0, 200), by: String(d?.artist || '').slice(0, 120), art: /^https?:/.test(a) ? a : '', t: m.currentTime, d: Number.isFinite(m.duration) ? m.duration : 0, on: !m.paused }; })()`,
  mediaTo: (t, by) => `(() => { const l = [...document.querySelectorAll('video,audio')], m = l.find(x => !x.paused && !x.muted) || (window.__glidePaused || []).find(x => x.isConnected) || l.find(x => x.currentTime > 0); if (m) m.currentTime = Math.max(0, ${by ? 'm.currentTime + ' : ''}${Number(t) || 0}); })()`,

  // where the biggest playing video sits on screen
  videoRect: `(() => { const v = [...document.querySelectorAll('video')].filter(x => !x.paused).map(x => x.getBoundingClientRect()).sort((a, b) => b.width * b.height - a.width * a.height)[0]; if (!v) return null;
    const x = Math.max(0, v.left), y = Math.max(0, v.top); return [x, y, Math.min(innerWidth, v.right) - x, Math.min(innerHeight, v.bottom) - y]; })()`,

  dimCSS: `html{filter:invert(.91) hue-rotate(180deg)!important;background:#fff!important}img,video,picture,canvas,iframe,embed,object,svg image,[style*="background-image"]{filter:invert(1) hue-rotate(180deg)!important}picture img{filter:none!important}`,

  // Breaks a real picture of the zapped element into pixels and blows them away.
  dust(shot, z, pane) {
    if (!shot || CALM) return;
    const img = new Image();
    img.onload = () => {
      const cv = $('#dust'), st = $('#stage').getBoundingClientRect(), pr = pane.getBoundingClientRect(), d = Math.min(2, devicePixelRatio);
      cv.width = st.width * d; cv.height = st.height * d; const cx = cv.getContext('2d'); cx.scale(d, d);
      const k = pr.width / z.vw, sc = img.width / z.vw; // zoomed pages: css px -> screen px, css px -> picture px
      const x0 = Math.max(0, z.x), y0 = Math.max(0, z.y), w = Math.min(z.vw, z.x + z.w) - x0, hh = Math.min(z.vh, z.y + z.h) - y0; if (w <= 0 || hh <= 0) return;
      const step = Math.max(3, Math.sqrt(w * hh / 9000)), off = h('canvas', { width: Math.ceil(w / step), height: Math.ceil(hh / step) }), ox = off.getContext('2d', { willReadFrequently: true });
      ox.drawImage(img, x0 * sc, y0 * sc, w * sc, hh * sc, 0, 0, off.width, off.height);
      const px = ox.getImageData(0, 0, off.width, off.height).data, P = [], L = pr.left - st.left, T = pr.top - st.top;
      for (let j = 0; j < off.height; j++) for (let i = 0; i < off.width; i++) { const o = (j * off.width + i) * 4; P.push({ x: L + (x0 + i * step) * k, y: T + (y0 + j * step) * k, c: `rgb(${px[o]},${px[o + 1]},${px[o + 2]})`, t: i / off.width * 520 + Math.random() * 260, vx: 30 + Math.random() * 120, vy: -20 - Math.random() * 110, s: step * k + .6 }); }
      const t0 = performance.now(); let lt = t0;
      (function fr(t) { const dt = Math.min(.04, Math.max(0, t - lt) / 1000); lt = t; cx.clearRect(0, 0, st.width, st.height); let live = false;
        for (const q of P) { const a = (t - t0 - q.t) / 850; if (a >= 1) continue; live = true; if (a > 0) { q.x += q.vx * dt; q.y += q.vy * dt; q.vx += (Math.sin(q.y * .03 + t * .003) * 190 + 60) * dt; q.vy += (Math.cos(q.x * .03) * 120 - 40) * dt; } cx.globalAlpha = a > 0 ? 1 - a : 1; cx.fillStyle = q.c; const s = a > 0 ? q.s * (1 - a * .6) : q.s; cx.fillRect(q.x, q.y, s, s); }
        live ? requestAnimationFrame(fr) : cx.clearRect(0, 0, st.width, st.height); })(t0);
    };
    img.src = shot;
  },
};
