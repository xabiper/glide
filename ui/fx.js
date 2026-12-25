'use strict';
// Big moments: how pages leave, the launch intro, the flick wheel, and window colours that follow the page.

/* ---------- pages shatter, burn or fall into a black hole, using their real picture ---------- */
const PageFX = (() => {
  const cv = $('#fx'); let G, P, raf = 0, W = 1, H = 1; const live = [];
  const VS = `#version 300 es
  layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec4 r; out vec2 uv; out float edge; out float li; out float al; uniform vec2 res,hit; uniform vec4 box; uniform float t;
  mat3 rot(vec3 k,float a){ k=normalize(k); float c=cos(a),s=sin(a),q=1.-c; return mat3(c+k.x*k.x*q,k.x*k.y*q+k.z*s,k.x*k.z*q-k.y*s,k.x*k.y*q-k.z*s,c+k.y*k.y*q,k.y*k.z*q+k.x*s,k.x*k.z*q+k.y*s,k.y*k.z*q-k.x*s,c+k.z*k.z*q); }
  void main(){ uv=a.xy/box.zw; edge=a.z; vec2 c=b.xy; vec2 d=c-hit; float L=length(d),wait=.09+L/2600.; float s=max(0.,t-wait); vec2 dir=d/(L+1.); float pw=1.+260./(L+120.);
    mat3 R=rot(r.xyz-.5,s*(2.+r.w*7.)); vec3 p=R*vec3(a.xy-c,0.); vec3 n=R*vec3(0,0,1); p.xy+=c+dir*s*(170.+r.w*240.)*pw+vec2((r.x-.5)*90.*s,s*s*1150.-s*140.*r.y); p.z+=s*(r.z-.25)*900.;
    float crack=smoothstep(0.,.06,t-L/9000.); p.xy+=(c-a.xy)*.012*crack*(1.-step(.001,s)); float per=1100./(1100.-min(p.z,800.)); vec2 mid=box.zw*.5; vec2 q=box.xy+mid+(p.xy-mid)*per; li=n.z; al=1.-smoothstep(.75,1.15,s); vec2 g=q/res*2.-1.; gl_Position=vec4(g.x,-g.y,0,1); }`;
  const init = () => { if (G) return; G = GLX(cv, { alpha: true, premultipliedAlpha: true });
    P = { shatter: G.prog(`uniform sampler2D img; uniform float t; in float edge; in float li; in float al; void main(){ vec3 c=texture(img,uv).rgb; float w=1.-smoothstep(0.,.05,edge); float gl=pow(abs(li),40.)*0.+pow(max(0.,1.-abs(abs(li)-.82)*7.),3.); c=li>0.?c*(.55+.45*abs(li)):c*.32+.05; c+=gl*.2+w*.22*smoothstep(0.,.05,t); o=vec4(c*al,al); }`, VS),
      burn: G.prog(`uniform sampler2D img; uniform vec4 box; uniform vec2 res,hit; uniform float t; void main(){ vec2 p=vec2(uv.x,1.-uv.y)*res-box.xy; if(p.x<0.||p.y<0.||p.x>box.z||p.y>box.w){ o=vec4(0); return; } float n=fbm(p*.011)*.75+fbm(p*.045+9.)*.3; float d=length(p-hit)/length(box.zw),q=d*.95+n*.55-pow(t,.8)*1.5+.05; vec2 cu=vec2(fbm(p*.02+t)-.5,-.4)*smoothstep(.16,0.,q)*.012; vec3 c=texture(img,p/box.zw+cu).rgb; float ch=smoothstep(.0,.15,q); c=mix(c*vec3(.11,.07,.05),c,ch); float em=smoothstep(.05,.0,abs(q-.012)); c+=em*mix(vec3(1.,.24,.03),vec3(1.,.72,.3),smoothstep(.02,0.,q))*1.15; float a=smoothstep(-.004,.008,q); vec2 g=p/7.+vec2(sin(p.y*.05+t*6.)*.8,t*34.); vec2 id=floor(g); float sp=step(.988,h21(id))*smoothstep(.36,.0,length(fract(g)-.5))*smoothstep(-.42,-.02,q)*step(q,0.); o=vec4(c*a+sp*vec3(1.,.5,.15)*(1.-a),max(a,sp*.9)); }`),
      hole: G.prog(`uniform sampler2D img; uniform vec4 box; uniform vec2 res,hit; uniform float t; void main(){ vec2 p=vec2(uv.x,1.-uv.y)*res-box.xy,d=p-hit; float r=length(d),e=t*t*(1.6-.5*t); float pull=e*1500./(1.+r*.0011),r0=r+pull*(.35+e*1.7); float an=e*(5.5*exp(-r*.0034)+1.1); float c=cos(an),s=sin(an); vec2 q=hit+mat2(c,-s,s,c)*(d/max(r,.01))*r0; float a=step(0.,q.x)*step(0.,q.y)*step(q.x,box.z)*step(q.y,box.w); vec3 k=texture(img,q/box.zw).rgb; float hr=e*46.*smoothstep(1.02,.86,t); k*=smoothstep(hr*.9,hr*3.2,r)*(1.-e*.25); float bh=smoothstep(hr,hr-2.,r)*step(.5,hr),ring=exp(-pow((r-hr*1.12)/(2.+hr*.09),2.))*step(1.,hr)*.8; a*=smoothstep(1.,.93,t); o=vec4(k*a*(1.-bh)+ring*vec3(1.,.8,.55),max(max(a,bh),ring)); }`) }; };
  // Real glass pieces: a Voronoi pattern packed tightly around the point of impact.
  function shards(w, hh, hx, hy) {
    const S = [], R = Math.random, far = Math.hypot(w, hh); for (let i = 0; i < 120; i++) { const a = R() * 6.283, r = far * .72 * R() ** 2.1 + 8, x = hx + Math.cos(a) * r, y = hy + Math.sin(a) * r; if (x > -20 && y > -20 && x < w + 20 && y < hh + 20) S.push([x, y]); } for (let i = 0; i < 26; i++) S.push([R() * w, R() * hh]);
    const out = []; for (const s of S) { let poly = [[0, 0], [w, 0], [w, hh], [0, hh]]; for (const q of S) { if (q === s || !poly.length) continue; const nx = q[0] - s[0], ny = q[1] - s[1], m = (q[0] ** 2 + q[1] ** 2 - s[0] ** 2 - s[1] ** 2) / 2, nxt = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], da = a[0] * nx + a[1] * ny - m, db = b[0] * nx + b[1] * ny - m; if (da <= 0) nxt.push(a); if (da < 0 !== db < 0) { const k = da / (da - db); nxt.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); } } poly = nxt; }
      if (poly.length < 3) continue; const c = poly.reduce((a, p) => [a[0] + p[0] / poly.length, a[1] + p[1] / poly.length], [0, 0]), r = [R(), R(), R(), R()], v = (p, e) => out.push(p[0], p[1], e, 0, c[0], c[1], 0, 0, ...r); poly.forEach((p, i) => { v(p, 0); v(poly[(i + 1) % poly.length], 0); v(c, 1); }); }
    return new Float32Array(out);
  }
  function frame(now) {
    raf = 0; const { gl } = G; G.to(null); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    for (let i = live.length - 1; i >= 0; i--) { const f = live[i], t = (now - f.t0) / 1000; if (t > f.len) { gl.deleteTexture(f.tex); if (f.buf) { gl.deleteBuffer(f.buf); gl.deleteVertexArray(f.vao); } live.splice(i, 1); continue; } P[f.kind].use({ img: f.tex, box: f.box, res: [W, H], hit: f.hit, t: f.kind === 'shatter' ? t : t / f.len }); if (f.kind === 'shatter') { gl.bindVertexArray(f.vao); gl.drawArrays(gl.TRIANGLES, 0, f.n); } else { gl.bindVertexArray(G.vao); gl.drawArrays(gl.TRIANGLES, 0, 3); } }
    gl.disable(gl.BLEND); if (live.length) raf = requestAnimationFrame(frame); else { gl.clear(gl.COLOR_BUFFER_BIT); cv.style.display = 'none'; }
  }
  return {
    kinds: ['Shatter', 'Burn', 'Black hole', 'Off'],
    async play(kind, src, rect, hit) { // rect and hit are in stage pixels
      if (CALM || !src) return; kind = { Shatter: 'shatter', Burn: 'burn', 'Black hole': 'hole' }[kind]; if (!kind) return; const im = new Image(); im.src = src; try { await im.decode(); init(); } catch { return; }
      const { gl } = G, d = Math.min(devicePixelRatio, 1.5), s = $('#stage'); W = s.clientWidth; H = s.clientHeight; if (!live.length || cv.width !== Math.round(W * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); } cv.style.display = 'block';
      const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      const f = { kind, tex, box: [rect.x, rect.y, rect.w, rect.h], hit: [clamp(hit[0] - rect.x, 0, rect.w), clamp(hit[1] - rect.y, 0, rect.h)], len: { shatter: 1.75, burn: 1.35, hole: 1.05 }[kind] };
      if (kind === 'shatter') { const v = shards(rect.w, rect.h, ...f.hit); f.n = v.length / 12; f.vao = gl.createVertexArray(); f.buf = gl.createBuffer(); gl.bindVertexArray(f.vao); gl.bindBuffer(gl.ARRAY_BUFFER, f.buf); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); } }
      f.t0 = performance.now(); live.push(f); frame(f.t0); return true;
    },
  };
})();

/* ---------- the window takes on the colours of the page, live while a video plays ---------- */
const Ambient = (() => {
  let last = '', busy = false; const root = document.documentElement;
  const put = c => { const k = c ? c.flat().join() : ''; if (k === last) return; last = k; document.body.classList.toggle('amb', !!c); document.body.classList.toggle('vid', !!target()?.playing); if (c) c.forEach((v, i) => root.style.setProperty('--amb' + i, `rgb(${v.join(' ')})`)); };
  async function tick() {
    if (busy || typeof S === 'undefined' || !S || document.hidden) return; const t = target(); if (!S.settings.ambient || over || !live(t) || t.errEl || t.found) return put(null); if (Smooth.holds(t)) return; if (!document.hasFocus() && !glide.test) return;
    busy = true; const r = t.playing ? await run(t, PageTools.videoRect) : null, c = await glide.colours(t.wcId, r).catch(() => null); busy = false; if (t === target()) put(c);
  }
  setInterval(() => { const t = typeof S !== 'undefined' && S && target(); if (t?.playing) tick(); }, 900); setInterval(tick, 4000);
  return { tick: () => setTimeout(tick, 80) };
})();

/* ---------- flick wheel: hold Option+Space (Ctrl+Space on Windows), flick towards an action, let go ---------- */
const Wheel = (() => {
  const el = $('#wheel'); let on = false, cx = 0, cy = 0, pick = -1, t0 = 0, acts = [];
  const list = () => [['New tab', 'plus', () => newTab()], ['Forward', 'arrow-right', () => forward()], ['Split', 'columns-2', () => splitCmd()], ['Zap', 'zap', () => zap()], ['Close page', 'x', () => CMD['close-tab']()], ['Reader', 'book-open', () => reader()], ['Back', 'arrow-left', () => back()], ['All tabs', 'layout-grid', () => toggleOverview()]];
  const paint = () => { $$('.sl', el).forEach((s, i) => s.classList.toggle('on', i === pick)); $('.hub', el).textContent = pick < 0 ? '' : acts[pick][0]; const n = $('.needle', el); n.style.opacity = pick < 0 ? 0 : 1; if (pick >= 0) n.style.transform = `rotate(${pick * 45}deg)`; };
  const aim = (x, y) => { const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy), p = r < 30 ? -1 : Math.round((Math.atan2(dy, dx) + Math.PI / 2) / (Math.PI / 4) + 8) % 8; if (p !== pick) { pick = p; paint(); } };
  function open(x, y) { if (on) return; on = true; pick = -1; t0 = performance.now(); acts = list(); cx = clamp(x, 150, innerWidth - 150); cy = clamp(y, 150, innerHeight - 150); hover(null);
    el.replaceChildren(h('div.ring'), h('div.needle'), h('div.hub'), ...acts.map((a, i) => { const r = i * Math.PI / 4 - Math.PI / 2, s = h('div.sl', { style: { left: Math.cos(r) * 98 + 'px', top: Math.sin(r) * 98 + 'px' } }, icon(a[1])); anim(s, [{ transform: `translate(${-Math.cos(r) * 80}px,${-Math.sin(r) * 80}px) scale(.3)`, opacity: 0 }, { transform: 'none', opacity: 1 }], 420, SPRING, { delay: i * 12, fill: 'backwards' }); return s; }));
    el.style.left = cx + 'px'; el.style.top = cy + 'px'; el.hidden = false; anim($('.ring', el), [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'none', opacity: 1 }], 420, SPRING); document.body.classList.add('dragging'); paint(); }
  function close(go) { if (!on) return; on = false; document.body.classList.remove('dragging'); const a = go && acts[pick]; if (a) { const s = $$('.sl', el)[pick]; anim(s, [{ transform: 'scale(1)' }, { transform: 'scale(1.5)', opacity: 0 }], 200, 'ease-out'); } anim(el, [{ opacity: 1 }, { opacity: 0, transform: `scale(${a ? 1.12 : .8})` }], 170, 'ease-out').onfinish = () => { if (!on) el.hidden = true; }; if (a) a[2](); else focusPage(); }
  addEventListener('keydown', e => { if (e.code === 'Space' && !e.metaKey && (WIN ? e.ctrlKey && !e.altKey : e.altKey && !e.ctrlKey)) { e.preventDefault(); if (!e.repeat && !on) open(PX ?? innerWidth / 2, PY ?? innerHeight / 2); } }, true); addEventListener('keyup', e => { if (on && (e.code === 'Space' || e.key === (WIN ? 'Control' : 'Alt'))) { e.preventDefault(); up(); } }, true); addEventListener('blur', () => { if (on && performance.now() - t0 > 400) close(false); });
  addEventListener('pointermove', e => on && aim(e.clientX, e.clientY)); addEventListener('pointerdown', e => { if (on) { e.preventDefault(); e.stopPropagation(); aim(e.clientX, e.clientY); close(true); } }, true); addEventListener('keydown', e => { if (on && e.key === 'Escape') { e.stopImmediatePropagation(); close(false); } }, true);
  function up() { if (on && (pick >= 0 || performance.now() - t0 > 350)) close(true); }
  return { open, up, get on() { return on; } }; // a quick tap leaves it open so you can click
})();

/* ---------- launch: strokes spin up into the Glide mark, then fly out and become the window ---------- */
function intro() {
  const el = $('#intro'); if (CALM || !S.settings.intro) { el.remove(); return 0; }
  const cv = $('canvas', el), cx = cv.getContext('2d'), d = Math.min(2, devicePixelRatio), W = innerWidth, H = innerHeight; cv.width = W * d; cv.height = H * d; cx.scale(d, d); cx.lineCap = 'round'; const e = h('span', { style: { color: 'var(--accent)', transition: 'none' } }); document.body.append(e); const col = getComputedStyle(e).color; e.remove();
  const P = []; for (let r = 1; r < 12; r++) for (let i = 0; i < r * 7; i++) P.push({ r: r * 17, a: i / (r * 7) * 6.283 + r * .4, k: r / 11, n: Math.random() }); const ease = x => 1 - (1 - clamp(x, 0, 1)) ** 4, t0 = performance.now(); $('b', el).replaceChildren(...[...'Glide'].map((c, i) => { const s = h('span', {}, c); anim(s, [{ opacity: 0, transform: 'translateY(26px) scale(.8)' }, { opacity: 1, transform: 'none' }], 620, SPRING, { delay: 430 + i * 55, fill: 'backwards' }); return s; }));
  let dead = false; const end = () => { if (dead) return; dead = true; el.remove(); }; el.onpointerdown = end;
  (function fr(now) { if (dead) return; const t = (now - t0) / 1000, o = clamp((t - 1.25) / .6, 0, 1), out = o * o * (3 - 2 * o); cx.clearRect(0, 0, W, H); cx.strokeStyle = col; const y0 = H / 2 - 34;
    for (const p of P) { const q = ease((t - p.k * .3) / .8); if (q <= 0) continue; const R = p.r * q + out * out * (Math.max(W, H) * .75 + p.n * 300) * (.5 + p.k), a = p.a + (1 - q) * 5 + t * .35 + out * 1.1, th = a + 1.32 - out * .95, l = (3 + (1 - p.k) * 8) * q + out * 46, x = W / 2 + Math.cos(a) * R, y = y0 + Math.sin(a) * R; cx.globalAlpha = (.28 + (1 - p.k) * .72) * q * (1 - out * .85); cx.lineWidth = 1.6 + (1 - p.k) * 3; cx.beginPath(); cx.moveTo(x - Math.cos(th) * l, y - Math.sin(th) * l); cx.lineTo(x + Math.cos(th) * l, y + Math.sin(th) * l); cx.stroke(); }
    if (t > 1.3 && !el.going) { el.going = true; anim(el, [{ backgroundColor: getComputedStyle(el).backgroundColor }, { backgroundColor: 'transparent' }], 480, 'ease', { fill: 'forwards' }); anim($('b', el), [{ opacity: 1 }, { opacity: 0, transform: 'scale(1.5)', letterSpacing: '.3em' }], 380, 'ease-in', { fill: 'forwards' }); el.style.pointerEvents = 'none'; }
    if (t > 1.95) return end(); requestAnimationFrame(fr); })(t0); setTimeout(end, 3500); return 1280;
}
