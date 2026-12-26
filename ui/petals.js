'use strict';
/* ---------- white petals ----------
   A page that closes turns into petals: they come loose at the left edge first, each in its own time, and drift off to the right. A tab that opens arrives on a gust of them.
   Every petal is the one from the launch, made in 3D, turning over as it goes. Drawn over the whole window, and only while there are any. */
const Petals = (() => {
  let cv, G, P, atlas, raf = 0, W = 1, H = 1; let sheet; const live = [], CELL = 62, SWEEP = 1.15;
  const VS = `#version 300 es
  layout(location=0) in vec4 a; layout(location=1) in vec4 b; out vec2 q; out vec4 k; out vec3 pg; uniform vec2 res; uniform vec4 box; uniform float t,mode; uniform sampler2D img;
  void main(){ float s=max(0.,t-a.z),L=b.w,z=a.w; vec2 c=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.;
    float on=step(a.z,t)*step(s,L),w=s*s; vec2 p=a.xy; float go=mode<.5?70.*s+(150.+b.x*210.)*w:(620.+b.x*720.)*s; p.x+=go*(z/64.*.35+.65); p.y+=(mode<.5?-46.*s*(b.y+.35)+(34.+b.z*58.)*w:(b.y-.5)*220.*s+30.*w)+sin(s*(2.2+b.z*2.4)+b.x*6.28)*(9.+16.*b.y)*min(1.,s*1.6);
    float an=(b.x-.5)*6.28+(b.y-.5)*3.4*s,cs=cos(an),sn=sin(an); float grow=mode<.5?mix(1.5,1.,smoothstep(0.,.5,s)):smoothstep(0.,.22,s); vec2 v=mat2(cs,sn,-sn,cs)*c*z*.5*grow;
    q=c*.5+.5; k=vec4(floor(b.y*24.+s*(7.+b.z*13.)),mode<.5?smoothstep(.02,.55,s):1.,on*(1.-smoothstep(L*.62,L,s))*(mode<.5?smoothstep(0.,.05,s):smoothstep(0.,.1,s)),z>105.?2.6:0.); pg=mode<.5?textureLod(img,clamp((a.xy-box.xy)/box.zw,0.,1.),3.).rgb:vec3(1); vec2 g=(p+v)/res*2.-1.; gl_Position=on>.5?vec4(g.x,-g.y,0,1):vec4(9,9,9,1); }`;
  function init() {
    if (G) return true; if (!sheet) { if (sheet === undefined) { sheet = null; const m = new Image(); m.src = 'media/pepper-petals.webp'; m.decode().then(() => { sheet = m; }).catch(() => {}); } return false; } cv = h('canvas', { id: 'petals', 'aria-hidden': 'true' }); document.body.append(cv); G = GLX(cv, { alpha: true, premultipliedAlpha: true }); const { gl } = G;
    P = { page: G.prog(`uniform sampler2D img,cells; uniform vec4 box; uniform vec2 res,n; uniform float t,cell; void main(){ vec2 p=vec2(uv.x,1.-uv.y)*res-box.xy; if(p.x<0.||p.y<0.||p.x>box.z||p.y>box.w){ o=vec4(0); return; } vec2 e0=p; p+=vec2(sin(p.y*.105+p.x*.03),sin(p.x*.118-p.y*.04))*8.; ivec2 c=ivec2(floor(p/cell)); float d=1e9,at=0.; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ ivec2 i=clamp(c+ivec2(x,y),ivec2(0),ivec2(n)-1); vec4 v=texelFetch(cells,i,0); float e=length(p-(vec2(i)+v.xy)*cell); if(e<d){ d=e; at=v.z*${(SWEEP * 1.6).toFixed(3)}; } } float s=t-at-(1.-min(1.,d/cell*1.25))*.09; vec3 k=texture(img,e0/box.zw).rgb; k=mix(k,vec3(1.,.985,.99),smoothstep(-.26,.02,s)*.85); float a=1.-smoothstep(0.,.055,s); o=vec4(k*a,a); }`),
      petal: G.prog(`uniform sampler2D atlas; in vec2 q; in vec4 k; in vec3 pg; void main(){ float f=mod(k.x,24.); vec2 u=(vec2(mod(f,6.),floor(f/6.))+clamp(q,.02,.98))/vec2(6,4); vec4 c=textureLod(atlas,u,k.w+max(0.,log2(length(fwidth(u*vec2(960,640)))))); float li=dot(c.rgb,vec3(.33))/max(c.a,.01); vec3 r=mix(pg*(.55+.6*li)*c.a,c.rgb,k.y); o=vec4(r,c.a)*k.z; }`, VS) };
    atlas = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, atlas); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); return true;
  }
  function size() { const d = Math.min(devicePixelRatio, 1.5), w = innerWidth, e = innerHeight; W = w; H = e; if (cv.width !== Math.round(w * d) || cv.height !== Math.round(e * d)) { cv.width = Math.round(w * d); cv.height = Math.round(e * d); } cv.style.display = 'block'; }
  function add(f, l) { const { gl } = G, d = new Float32Array(l.flat()); f.n = l.length; f.vao = gl.createVertexArray(); f.buf = gl.createBuffer(); gl.bindVertexArray(f.vao); gl.bindBuffer(gl.ARRAY_BUFFER, f.buf); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); for (let i = 0; i < 2; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); } f.len = Math.max(...l.map(p => p[2] + p[7])); f.t0 = performance.now(); live.push(f); if (!raf) frame(f.t0); }
  function drop(f) { const { gl } = G; for (const x of [f.tex, f.cells]) if (x) gl.deleteTexture(x); gl.deleteBuffer(f.buf); gl.deleteVertexArray(f.vao); }
  function frame(now) {
    raf = 0; const { gl } = G; G.to(null); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    for (let i = live.length - 1; i >= 0; i--) if ((now - live[i].t0) / 1000 > live[i].len) drop(live.splice(i, 1)[0]);
    for (const f of live) { const t = Math.max(0, (now - f.t0) / 1000); if (f.tex && t < SWEEP * 1.6 + .3) { P.page.use({ img: f.tex, cells: f.cells, box: f.box, res: [W, H], n: f.grid, t, cell: CELL }); gl.bindVertexArray(G.vao); gl.drawArrays(gl.TRIANGLES, 0, 3); } P.petal.use({ atlas, img: f.tex || atlas, box: f.box || [0, 0, 1, 1], res: [W, H], t, mode: f.tex ? 0 : 1 }); gl.bindVertexArray(f.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, f.n); }
    gl.bindVertexArray(null); gl.disable(gl.BLEND); if (live.length) raf = requestAnimationFrame(frame); else { gl.clear(gl.COLOR_BUFFER_BIT); cv.style.display = 'none'; }
  }
  const R = Math.random;
  return {
    get busy() { return live.length; }, last: null,
    ready() { return init(); },
    async leave(src, r, begun) { // r: where the page was, in window pixels
      if (CALM || !src) return; const im = new Image(); im.src = src; try { await im.decode(); for (let i = 0; i < 20 && !init(); i++) await new Promise(k => setTimeout(k, 25)); if (!G) return; } catch { return; } size(); const { gl } = G, nx = Math.ceil(r.width / CELL), ny = Math.ceil(r.height / CELL), px = new Uint8Array(nx * ny * 4), l = [];
      for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const u = .15 + R() * .7, v = .15 + R() * .7, at = clamp(((x + u) / nx * .74 + R() * .2 + .06 * Math.sin(y * .9 + 1.3)) / 1, 0, .99), i = (y * nx + x) * 4; px.set([u * 255, v * 255, at * 255, 255], i); const X = r.left + (x + Math.round(u * 255) / 255) * CELL, Y = r.top + (y + Math.round(v * 255) / 255) * CELL, T = Math.round(at * 255) / 255 * SWEEP * 1.6; l.push([X, Y, T, 40 + R() * 34, R(), R(), R(), 1.25 + R() * .8]); if (R() < .3) l.push([X + 14, Y - 10, T + .05, 20 + R() * 20, R(), R(), R(), 1.3 + R() * .9]); if (R() < .025) l.push([X, Y, T, 110 + R() * 60, R(), R(), R(), 1.5]); }
      const T = (w, e, d, f) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); if (d) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, e, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE); if (!d) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, d ? gl.NEAREST : gl.LINEAR); return x; };
      { const mean = q => q.reduce((n, p) => n + p[2], 0) / q.length, at = k => l.filter(p => p[0] > r.left + r.width * k / 3 && p[0] < r.left + r.width * (k + 1) / 3); this.last = { n: l.length, when: [0, 1, 2].map(k => mean(at(k))) }; }
      l.sort((a, b) => a[3] - b[3]); add({ tex: T(0, 0, null, gl.LINEAR_MIPMAP_LINEAR), cells: T(nx, ny, px, gl.NEAREST), box: [r.left, r.top, r.width, r.height], grid: [nx, ny] }, l); begun?.(); return true;
    },
    gust(r, n = 90) { if (CALM || !init()) return; size(); const l = []; for (let i = 0; i < n; i++) { const big = R() < .07; l.push([r.left - 20 + R() * r.width * .12, r.top + R() * r.height, R() * .55, big ? 110 + R() * 60 : 22 + R() * 40, R(), R(), R(), 1.1 + R() * .7]); } l.sort((a, b) => a[3] - b[3]); add({}, l); },
    puff(x, y, w = 0, n = 8) { if (CALM || !init()) return; size(); const l = []; for (let i = 0; i < n; i++) l.push([x + R() * w, y + (R() - .5) * 18, R() * .22, 13 + R() * 12, R() * .12 - .68, R(), R(), .9 + R() * .6]); add({}, l); },
  };
})();
