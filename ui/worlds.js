'use strict';
// The start page's living worlds. Each one is drawn live on the graphics chip and reacts to the pointer.
const GLX = (() => {
  const VS = `#version 300 es
  out vec2 uv; void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); uv = p; gl_Position = vec4(p*2.-1.,0.,1.); }`;
  const HEAD = `#version 300 es
  precision highp float; precision highp sampler2D; in vec2 uv; out vec4 o;
  float h11(float p){ p=fract(p*.1031); p*=p+33.33; return fract(p*(p+p)); }
  float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
  float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
  float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
  vec3 hsl(float h,float s,float l){ vec3 k=mod(vec3(0,8,4)+h/30.,12.); return l-s*min(l,1.-l)*clamp(min(k-3.,9.-k),-1.,1.); }
  `;
  return function (canvas, opts = {}) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, premultipliedAlpha: true, ...opts }); if (!gl) throw Error('no webgl2');
    gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear'); const vao = gl.createVertexArray();
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); return x; };
    const user = p => {
      const loc = {}, info = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const u = gl.getActiveUniform(p, i), n = u.name.replace('[0]', ''); loc[n] = gl.getUniformLocation(p, u.name); info[n] = u.type; }
      return u => { gl.useProgram(p); let unit = 0; for (const k in u) { const l = loc[k], v = u[k]; if (!l) continue; if (info[k] === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v.tex || v); gl.uniform1i(l, unit++); } else if (typeof v === 'number') gl.uniform1f(l, v); else if (info[k] === gl.FLOAT) gl.uniform1fv(l, v); else gl['uniform' + ({ [gl.FLOAT_VEC2]: 2, [gl.FLOAT_VEC3]: 3, [gl.FLOAT_VEC4]: 4 })[info[k]] + 'fv'](l, v); } };
    };
    const self = {
      gl, vao,
      prog(fs, vs = VS, later = false) {
        if (later) { // hand it to the graphics driver now and look at the result when it is needed: meanwhile the page keeps moving
          const p = gl.createProgram(), S = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, HEAD + fs]].map(([t, s]) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); return x; }); gl.linkProgram(p); let use = null; const par = gl.getExtension('KHR_parallel_shader_compile');
          return { p, done: () => !par || gl.getProgramParameter(p, par.COMPLETION_STATUS_KHR), ready() { if (use) return; if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(S.map(x => gl.getShaderInfoLog(x)).join(' ') + gl.getProgramInfoLog(p)); use = user(p); }, use(u) { this.ready(); use(u); return this; } };
        }
        const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, HEAD + fs)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
        const use = user(p); return { p, use(u) { use(u); return this; } };
      },
      tex(w, h, { half = false, mip = false, filter = gl.LINEAR } = {}) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, mip ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, half ? gl.RGBA16F : gl.RGBA8, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return { tex: t, f, w, h, free() { gl.deleteTexture(t); gl.deleteFramebuffer(f); } }; },
      pair(w, h, o) { let a = self.tex(w, h, o), b = self.tex(w, h, o); return { w, h, get read() { return a; }, get write() { return b; }, swap() { [a, b] = [b, a]; }, free() { a.free(); b.free(); } }; },
      to(t) { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.f : null); gl.viewport(0, 0, t ? t.w : canvas.width, t ? t.h : canvas.height); },
      full(t) { self.to(t); gl.bindVertexArray(vao); gl.drawArrays(gl.TRIANGLES, 0, 3); },
      // small instanced quads: data is a flat Float32Array with `n` floats per item, split over vec4 attributes
      sprites(n) { const v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); for (let i = 0; i < n / 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, n * 4, i * 16); gl.vertexAttribDivisor(i, 1); } return { draw(data, count) { gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count); } }; },
      end() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
    };
    return self;
  };
})();
const mixHue = h => ((h % 360) + 360) % 360;
// theme hues are oklch angles; shaders use plain hsl, so nudge them to match by eye
const toHsl = h => { const m = [[0, 340], [30, 12], [60, 32], [90, 46], [130, 95], [155, 145], [195, 185], [232, 203], [265, 226], [300, 268], [330, 305], [360, 340]]; h = mixHue(h); for (let i = 1; i < m.length; i++) if (h <= m[i][0]) { let a = m[i - 1][1], b = m[i][1]; if (i === 1) a -= 360; const k = (h - m[i - 1][0]) / (m[i][0] - m[i - 1][0]); return mixHue(a + (b - a) * k); } return h; };

const WORLDS = {
  /* ---------- a rainy window at night: wipe the fog, watch drops run ---------- */
  rain: { label: 'Rain', scale: 1, make(cv) {
    const G = GLX(cv), { gl } = G; let W = 1, H = 1, S = 1, hue = 210, fog, dropT, wipe = null, last = null, acc = 0; const scene = G.tex(1024, 640, { mip: true });
    const SPR = `#version 300 es
    layout(location=0) in vec4 a; layout(location=1) in vec4 b; out vec2 uv; out vec4 c; uniform vec2 res;
    void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; uv=q; c=b; vec2 p=(a.xy+q*a.zw)/res*2.-1.; gl_Position=vec4(p.x,-p.y,0.,1.); }`;
    const sky = G.prog(`uniform float hue,t,asp; void main(){ vec2 p=vec2(uv.x*asp,uv.y); vec3 c=mix(hsl(hue+25.,.45,.12),hsl(hue,.5,.035),smoothstep(.25,.95,uv.y));
      for(int i=0;i<3;i++){ float f=float(i),x=p.x*(5.+f*3.)+f*17.,id=floor(x),hh=.62-f*.13+h11(id+f*9.)*.24; if(uv.y<hh){ c=mix(c,hsl(hue+8.,.4,.05-f*.012),.75); vec2 w=vec2(fract(x)*5.,uv.y*(60.-f*12.)); float on=step(.72,h21(floor(w)+id*7.))*step(.2,fract(w.x))*step(.35,fract(w.y)); c+=on*hsl(mix(38.,hue,step(.7,h11(id+f))),.75,.55)*(.1+f*.05); } }
      c+=hsl(hue+30.,.6,.3)*.22*exp(-abs(uv.y-.34)*7.); if(uv.y<.24) c=mix(c,hsl(hue,.35,.03),.8); o=vec4(c,1); }`);
    const disc = G.prog(`in vec4 c; void main(){ float d=length(uv); float a=smoothstep(1.,.9,d)*(.55+.45*smoothstep(.55,.98,d)); o=vec4(c.rgb*c.a*a,1); }`, SPR);
    const dropP = G.prog(`in vec4 c; void main(){ vec2 q=uv; q.x/=1.-max(0.,-q.y)*c.x*.35; float d=length(q); float a=smoothstep(1.,.82,d); if(a<.01) discard; float z=sqrt(max(0.,1.-d*d)); o=vec4(uv*.5+.5,z,a); }`, SPR);
    const fogP = G.prog(`uniform sampler2D prev,drops; uniform vec2 a,b,res; uniform float rad,dt,on; void main(){ float f=texture(prev,uv).r; f=min(1.,f+dt*(f>.42?.13:.035)); vec2 p=vec2(uv.x,1.-uv.y)*res,ab=b-a; float h=clamp(dot(p-a,ab)/max(dot(ab,ab),.001),0.,1.),d=length(p-a-ab*h); d+=(vn(p*.12)-.5)*9.; f=min(f,mix(1.,smoothstep(rad*.55,rad,d),on)); f=min(f,1.-smoothstep(.35,1.,texture(drops,uv).a)*.5); o=vec4(f,0,0,1); }`);
    const show = G.prog(`uniform sampler2D sc,drops,fog; uniform vec2 res; uniform float hue,t;
      vec3 see(vec2 u,float l){ return textureLod(sc,u,l).rgb; }
      void main(){ vec2 px=uv*res; vec4 D=texture(drops,uv); float f=texture(fog,uv).r; float e=texture(fog,uv+vec2(0,3)/res).r-texture(fog,uv-vec2(0,3)/res).r;
        vec2 n=vec2(0); float lit=0.; // fine mist beads that sit on fogged glass
        for(int k=0;k<2;k++){ float g=k==0?17.:9.; vec2 c=floor(px/g),r=h22(c+float(k)*31.),q=(fract(px/g)-.5-(r-.5)*.55)*2.; float life=fract(r.x*7.+t*.012*(.4+r.y)),s=(.22+.5*r.y)*smoothstep(0.,.25,life)*smoothstep(1.,.9,life)*step(.42,h21(c+7.)),d=length(q)/max(s,.001); if(d<1.){ float m=smoothstep(1.,.6,d)*smoothstep(.1,.5,f); n+=q/max(s,.01)*m*.4; lit+=m*.42; } }
        vec3 clear=see(uv+n*.05,3.1)*.55+see(uv+n*.05,2.1)*.35+see(uv,5.)*.3,misty=see(uv,4.6)*.8+see(uv,6.3)*.6+hsl(hue,.26,.07); vec3 c=mix(clear,misty,f*.86);
        c=mix(c,see(uv-n*.16,2.4)*1.15,clamp(lit,0.,1.)*.55);
        if(D.a>.01){ vec2 m=(D.xy*2.-1.); vec2 ru=clamp(vec2(uv.x-m.x*.2,mix(uv.y,.36,.6)+m.y*.3),0.,1.); vec3 r=see(ru,2.6)*1.5+see(ru,4.5)*.55+hsl(hue,.3,.05); float rim=pow(1.-D.z,2.2); r*=1.-rim*.8; r+=pow(max(0.,dot(normalize(vec3(m.x,-m.y,D.z+.2)),normalize(vec3(-.45,.75,.6)))),28.)*vec3(.8,.9,1.)*.75; c=mix(c,r,D.a); }
        c+=max(0.,-e)*vec3(.55,.65,.75)*.35; c*=1.-.35*length(uv-.5); c+=(h21(px+t)-.5)*.012; o=vec4(pow(c,vec3(.9)),1); }`);
    const lights = [], drops = [], spr = G.sprites(8); let DL = new Float32Array(8 * 240), DD = new Float32Array(8 * 1400);
    const R = Math.random; for (let i = 0; i < 120; i++) { const road = i < 34; lights.push({ road, x: R(), y: road ? .7 + R() * .2 : .3 + R() ** 1.6 * .42, r: road ? .012 + R() * .014 : .006 + R() * .022, v: road ? (i % 2 ? .035 : -.03) * (.6 + R() * .8) : 0, k: R(), w: R() * 6 }); }
    const col = l => { const c = l.road ? (l.v > 0 ? [1, .16, .1] : [1, .93, .78]) : l.k < .45 ? [1, .66, .3] : l.k < .6 ? [1, .3, .24] : l.k < .72 ? [.3, .95, .65] : null; if (c) return c; const a = (hue + (l.k - .86) * 160) * Math.PI / 180; return [.55 + .45 * Math.cos(a), .55 + .45 * Math.cos(a - 2.09), .55 + .45 * Math.cos(a + 2.09)]; };
    const add = (x, y, r, v = 0) => { if (drops.length < 1300) drops.push({ x, y, r, v, w: 0, s: 0, t: 0, n: R() * 9 }); };
    return {
      size(w, h, d) { W = w; H = h; S = d; cv.width = w * d; cv.height = h * d; fog?.free(); dropT?.free(); fog = G.pair(Math.ceil(w / 2), Math.ceil(h / 2)); dropT = G.tex(Math.ceil(w * Math.min(d, 1.5)), Math.ceil(h * Math.min(d, 1.5))); gl.bindFramebuffer(gl.FRAMEBUFFER, fog.read.f); gl.clearColor(1, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); if (!drops.length) for (let i = 0; i < W * H / 3800; i++) add(R() * W, R() * H, 2 + R() ** 3 * 11); },
      hue(h) { hue = toHsl(h); }, tone: () => 'dark',
      move(x, y) { wipe = { a: last || [x, y], b: [x, y] }; if (last) { const d = Math.hypot(x - last[0], y - last[1]); acc += d; for (const q of drops) if (Math.hypot(q.x - x, q.y - y) < 34) q.dead = true; if (acc > 60) { acc = 0; add(x + (R() - .5) * 60, y + 26 + R() * 10, 3 + R() * 4.5, 10); } } last = [x, y]; },
      leave() { last = null; },
      tap(x, y) { for (let i = 0; i < 26; i++) { const a = R() * 6.28, d = 30 + R() * 90; add(x + Math.cos(a) * d, y + Math.sin(a) * d, 2 + R() * 7); } },
      frame(t, dt) {
        acc *= .98; for (let i = R() < dt * 26 ? 0 : 1; i < 1; i++) add(R() * W, R() * H * .95, 2 + R() ** 3 * 8); if (R() < dt * .55) add(R() * W, -8, 8.5 + R() * 4, 60);
        drops.sort((a, b) => a.y - b.y);
        for (let i = 0; i < drops.length; i++) { const q = drops[i]; if (q.dead) continue;
          if (q.r > 9 || q.v > 1) { const want = q.r > 7.4 ? (q.r - 5) * 30 * (.35 + .65 * Math.abs(Math.sin(t * .7 + q.n) * Math.sin(t * .31 + q.n * 2))) : 0; q.v += (want - q.v) * dt * 3; const dy = q.v * dt; q.y += dy; q.w = Math.sin(q.y * .021 + q.n) * .35; q.x += q.w * dy; q.s += (Math.min(1.1, q.v / 210) - q.s) * dt * 5; q.t += dy; if (q.t > 11 + R() * 16) { q.t = 0; q.r -= .11; add(q.x + (R() - .5) * 3, q.y - q.r * 1.5, Math.max(1.1, q.r * (.16 + R() * .2))); } }
          for (let j = i + 1; j < drops.length && drops[j].y - q.y < q.r + 14; j++) { const p = drops[j]; if (p.dead) continue; const rr = (q.r + p.r) * .82; if (Math.abs(p.x - q.x) < rr && Math.hypot(p.x - q.x, p.y - q.y) < rr) { const big = q.r > p.r ? q : p, sm = big === q ? p : q; big.r = Math.min(15, Math.cbrt(big.r ** 3 + sm.r ** 3 * .75)); big.v = Math.max(big.v, 14); sm.dead = true; if (sm === q) break; } }
          if (q.y > H + 30) q.dead = true; }
        for (let i = drops.length - 1; i >= 0; i--) if (drops[i].dead) drops.splice(i, 1);
        sky.use({ hue, t, asp: W / H }); G.full(scene); let n = 0; const sw = 1024, sh2 = 640; for (const l of lights) { l.x += l.v * dt; if (l.x > 1.08) l.x = -.08; if (l.x < -.08) l.x = 1.08; const c = col(l), b = l.road ? .8 : .45 + .3 * Math.sin(t * .6 + l.w), rx = l.r * sw * Math.min(1.4, H / W * 1.6), ry = l.r * sw * Math.min(1.4, H / W * 1.6) * (W / H) / (sw / sh2); DL.set([l.x * sw, l.y * sh2, rx, ry, ...c, b], n++ * 8); if (l.road) DL.set([l.x * sw, (l.y + .09) * sh2, rx * .7, ry * 3.4, ...c, .1], n++ * 8); }
        G.to(scene); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); disc.use({ res: [sw, sh2] }); spr.draw(DL, n); gl.disable(gl.BLEND); gl.bindTexture(gl.TEXTURE_2D, scene.tex); gl.generateMipmap(gl.TEXTURE_2D);
        n = 0; for (const q of drops) DD.set([q.x, q.y - q.s * q.r * .6, q.r * (1 - q.s * .12), q.r * (1.08 + q.s * .75), .25 + q.s, 0, 0, 0], n++ * 8);
        G.to(dropT); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); dropP.use({ res: [W, H] }); if (n) spr.draw(DD, n);
        const w = wipe; wipe = null; fogP.use({ prev: fog.read, drops: dropT, a: w ? w.a : [-999, -999], b: w ? w.b : [-999, -999], res: [W, H], rad: 38, dt, on: w ? 1 : 0 }); G.full(fog.write); fog.swap();
        show.use({ sc: scene, drops: dropT, fog: fog.read, res: [W, H], hue, t }); G.full(null);
      },
      end: G.end,
    };
  } },

  /* ---------- above the clouds, at whatever time it really is ---------- */
  sky: { label: 'Sky', scale: .62, make(cv) {
    const G = GLX(cv); let W = 1, H = 1, hue = 210, cx = .5, cy = .5, tx = .5, ty = .5; const wake = new Float32Array(24).fill(-99), rings = new Float32Array(8).fill(-99); let wi = 0, lx = -9, ly = -9, ri = 0, hourAt = -1, sun = null, star = [-9, 0, 0];
    const hour = () => WORLDS.hour ?? (new Date().getHours() + new Date().getMinutes() / 60);
    const P = G.prog(`uniform vec2 res,look; uniform float t,day,dusk,hue; uniform vec3 sd,star; uniform vec3 wake[8]; uniform vec3 ring[2];
      float den(vec3 p,int q){ float b=smoothstep(.0,-.55,p.y)*smoothstep(-2.6,-1.,p.y); if(b<=0.) return 0.; vec2 w=p.xz*.42+vec2(t*.02,t*.045); float n=vn(w)*.55+vn(w*2.3+7.+p.y*.8)*.27; if(q>1) n+=vn(w*5.2-p.y*2.+t*.03)*.15+vn(w*11.+p.y*4.)*.085+vn(w*23.-p.y*9.)*.04; else n+=.135;
        float big=vn(p.xz*.13+vec2(3.,t*.012)); float d=n+big*.42-.62-p.y*.24-smoothstep(-.2,.05,p.y)*.4;
        for(int i=0;i<8;i++){ float r=length(p.xz-wake[i].xy); d-=.42*exp(-r*r*2.4)*exp(-(t-wake[i].z)*.5); } for(int i=0;i<2;i++){ float a=t-ring[i].z,r=length(p.xz-ring[i].xy)-a*4.; d+=(.32*exp(-r*r*3.)-.5*exp(-(r+.9)*(r+.9)*1.6))*exp(-a*.8); }
        return clamp(d*4.2,0.,1.)*b; }
      void main(){ vec2 p=(uv*res-.5*res)/res.y; vec3 ro=vec3(look.x*.6,1.15,0.),rd=normalize(vec3(p.x+look.x*.16,p.y-.13+look.y*.07,1.25)); float up=rd.y,ca=max(dot(rd,sd),0.);
        vec3 zen=mix(hsl(hue+14.,.6,.055),mix(hsl(hue,.68,.5),hsl(hue+24.,.42,.36),dusk),day),hor=mix(hsl(hue+22.,.5,.15),mix(hsl(hue-6.,.75,.86),vec3(1.,.66,.45),dusk),day); vec3 sunc=mix(vec3(.62,.74,1.),mix(vec3(1.,.95,.84),vec3(1.,.62,.32),dusk),day);
        vec3 c=mix(hor,zen,pow(clamp(up*1.9+.06,0.,1.),.62)); c=mix(c,mix(sunc,vec3(1.,.995,.97),day*(1.-dusk)),clamp((pow(ca,9.)*.2+pow(ca,90.)*.4)*mix(.35,1.,day),0.,1.)); float dk=mix(.99975,.9994,day); vec3 disk=mix(vec3(.86,.9,.97)*(.86+.14*vn(p*38.)),mix(vec3(1.,.985,.94),vec3(1.,.86,.62),dusk),day); float moon=smoothstep(dk,dk+.00012,ca);
        if(day<.6){ vec2 q=rd.xy/rd.z*90.,i=floor(q),r=h22(i); float s=step(.86,h21(i+3.))*smoothstep(.16,.0,length(fract(q)-r*.7-.15)); c+=s*(.62+.38*sin(t*(1.+r.x*3.)+r.y*40.))*(1.-day*1.6)*smoothstep(0.,.2,up); float au=fbm(vec2(rd.x*3.+t*.03,t*.05))*smoothstep(.02,.22,up)*smoothstep(.62,.2,up); c+=hsl(hue-40.+60.*uv.x,.8,.5)*pow(au,2.2)*.75*(1.-day*1.6)*(.75+.25*sin(rd.x*26.+fbm(vec2(rd.x*6.,t*.08))*14.));
          float a=(t-star.x)*1.3; if(a<1.){ vec2 h=star.yz+vec2(-.75,-.28)*a,q2=p-h,dir=normalize(vec2(.75,.28)); float al=dot(q2,dir),ac=abs(dot(q2,vec2(-dir.y,dir.x))); c+=smoothstep(.0035,0.,ac)*smoothstep(.26,0.,al)*step(0.,al)*(1.-a)*1.5; } }
        c=mix(c,disk,moon); float T=1.; vec3 acc=vec3(0); if(up<.12){ float s0=max(.2,(ro.y-.15)/max(.02,-up+.03)*.55); s0=min(s0,7.); float jit=fract(52.9829*fract(dot(floor(uv*res),vec2(.06711,.00584)))),s=s0+jit*(.07+s0*.03); vec3 lit=mix(vec3(.16,.2,.32),mix(vec3(1.),vec3(1.,.72,.52),dusk),day),shd=mix(hsl(hue+18.,.45,.075),mix(hsl(hue,.42,.7),hsl(hue+45.,.3,.42),dusk),day);
          for(int i=0;i<64;i++){ vec3 q=ro+rd*s; if(q.y>.1&&up>0.) break; if(q.y<-2.6||s>34.||T<.03) break; float d=den(q,s<11.?2:1); if(d>.01){ float l=clamp((d-den(q+sd*.38,1))*1.5+.52,0.,1.)*mix(.62,1.,smoothstep(-1.6,-.1,q.y)); vec3 k=mix(shd,lit,l)+sunc*pow(ca,5.)*.22*(1.-d); k=mix(k,hor,1.-exp(-s*s*.0026)); float a=1.-exp(-d*(.13+s*.021)*8.); acc+=T*a*k; T*=1.-a; } s+=.07+s*.032; } if(up<.0){ vec3 deep=mix(mix(shd,hor,.45),hor,smoothstep(-.3,0.,up)); acc+=T*deep*smoothstep(0.,-.03,up); T*=1.-smoothstep(0.,-.03,up); } }
        c=c*T+acc; c=mix(c,hor,.5*exp(-abs(up+.005)*26.)); o=vec4(c+(h21(uv*res+t)-.5)*.01,1); }`);
    const place = () => { const h = hour(); if (Math.abs(h - hourAt) < .01) return; hourAt = h; const e = Math.sin((h - 6) / 12 * Math.PI), day = clamp(e * 5 + .55, 0, 1), dusk = clamp(1 - Math.abs(e - .06) * 3.6, 0, 1), el = e > -.11 ? .05 + Math.max(0, e) * .27 : .27, v = [.5, el, 1.25], l = Math.hypot(...v); sun = { day, dusk, sd: v.map(x => x / l) }; };
    const hit = (x, y) => { const p = [(x - .5 * W) / H, (H * .5 - y) / H], d = [p[0] + (cx - .5) * .16, p[1] - .13 + (.5 - cy) * .07, 1.25], l = Math.hypot(...d), r = d.map(v => v / l); if (r[1] > -.03) return null; const s = Math.min(1.75 / -r[1], 14); return [(cx - .5) * .6 + r[0] * s, r[2] * s]; }; let now = 0;
    return {
      size(w, h, d) { W = w; H = h; cv.width = Math.ceil(w * .62 * Math.min(d, 1.6)); cv.height = Math.ceil(h * .62 * Math.min(d, 1.6)); }, hue(h) { hue = toHsl(h); hue = hue > 170 && hue < 250 ? hue : 208 + Math.sin(hue / 57) * 14; }, tone() { place(); return sun.day > .72 && sun.dusk < .75 ? 'light' : 'dark'; },
      move(x, y) { tx = x / W; ty = y / H; if (Math.hypot(x - lx, y - ly) > 26) { lx = x; ly = y; const g = hit(x, y); if (g) { wake.set([...g, now], wi * 3); wi = (wi + 1) % 8; } } }, leave() { tx = ty = .5; },
      tap(x, y) { const g = hit(x, y); if (g) { rings.set([...g, now], ri * 3 % 6); ri++; } else star = [now, (x - W / 2) / H + .1, (H / 2 - y) / H + .06]; },
      frame(t, dt) { now = t; place(); cx += (tx - cx) * dt * 2; cy += (ty - cy) * dt * 2; P.use({ res: [cv.width, cv.height], look: [cx - .5, .5 - cy], t, day: sun.day, dusk: sun.dusk, hue, sd: sun.sd, star, wake, ring: rings.subarray(0, 6) }); G.full(null); }, end: G.end,
    };
  } },

  /* ---------- real fluid: stir coloured ink with the pointer ---------- */
  ink: { label: 'Ink', scale: 1, make(cv) {
    const G = GLX(cv), { gl } = G; let W = 1, H = 1, hue = 210, vel, pr, div, dye, idle = 0, seedy = 0, dark = true, bg = [0, 0, 0], sw = 0; const q = [];
    const splat = G.prog(`uniform sampler2D s; uniform vec2 p; uniform vec3 c; uniform float r,asp; void main(){ vec2 d=uv-p; d.x*=asp; o=vec4(texture(s,uv).xyz+exp(-dot(d,d)/r)*c,1); }`), adv = G.prog(`uniform sampler2D v,s; uniform vec2 px; uniform float dt,k; void main(){ vec2 c=uv-dt*texture(v,uv).xy*px; o=vec4(texture(s,c).xyz/(1.+k*dt),1); }`);
    const N = `vec2 L=uv-vec2(px.x,0),R=uv+vec2(px.x,0),B=uv-vec2(0,px.y),T=uv+vec2(0,px.y);`, dv = G.prog(`uniform sampler2D v; uniform vec2 px; void main(){ ${N} float l=texture(v,L).x,r=texture(v,R).x,b=texture(v,B).y,t=texture(v,T).y; vec2 c=texture(v,uv).xy; if(L.x<0.)l=-c.x; if(R.x>1.)r=-c.x; if(T.y>1.)t=-c.y; if(B.y<0.)b=-c.y; o=vec4(.5*(r-l+t-b),texture(v,R).y-texture(v,L).y-texture(v,T).x+texture(v,B).x,0,1); }`), ps = G.prog(`uniform sampler2D p,d; uniform vec2 px; void main(){ ${N} o=vec4((texture(p,L).x+texture(p,R).x+texture(p,B).x+texture(p,T).x-texture(d,uv).x)*.25,0,0,1); }`), gr = G.prog(`uniform sampler2D p,v; uniform vec2 px; void main(){ ${N} o=vec4(texture(v,uv).xy-vec2(texture(p,R).x-texture(p,L).x,texture(p,T).x-texture(p,B).x),0,1); }`), cu = G.prog(`uniform sampler2D v,d; uniform vec2 px; uniform float dt; void main(){ ${N} float l=abs(texture(d,L).y),r=abs(texture(d,R).y),b=abs(texture(d,B).y),t=abs(texture(d,T).y),c=texture(d,uv).y; vec2 f=vec2(t-b,l-r); f=f/(length(f)+1e-4)*24.*c; o=vec4(clamp(texture(v,uv).xy+f*dt,-900.,900.),0,1); }`);
    const show = G.prog(`uniform sampler2D s; uniform vec2 px; uniform vec3 bg; uniform float dark; void main(){ vec3 c=texture(s,uv).rgb; float a=length(texture(s,uv+vec2(px.x,0)).rgb)-length(texture(s,uv-vec2(px.x,0)).rgb),b=length(texture(s,uv+vec2(0,px.y)).rgb)-length(texture(s,uv-vec2(0,px.y)).rgb); vec3 n=normalize(vec3(-a,-b,.22)); float l=dot(n,normalize(vec3(-.4,.7,.7))); vec3 k=c/(1.+max(c.r,max(c.g,c.b))*.55); vec3 D=bg+k*(.62+.5*l)+pow(max(l,0.),24.)*.1*min(1.,length(c)); float m=max(c.r,max(c.g,c.b)); vec3 L=bg*mix(vec3(1),pow(c/max(m,.001)*.8+.1,vec3(.8)),clamp(m*1.05,0.,.94))*(.93+.1*l); o=vec4(mix(L,D,dark)+(h21(uv*999.)-.5)*.008,1); }`);
    const put = (x, y, vx, vy, c, r) => { const asp = W / H; splat.use({ s: vel.read, p: [x, y], c: [vx, vy, 0], r: r * 1.2, asp }); G.full(vel.write); vel.swap(); splat.use({ s: dye.read, p: [x, y], c, r, asp }); G.full(dye.write); dye.swap(); };
    const colour = () => { const h = toHsl(hue + Math.sin(seedy += .37) * 46), f = n => { const k = (n + h / 30) % 12; return .5 - .5 * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; const s = dark ? .3 : .34; return [f(0) * s, f(8) * s, f(4) * s]; };
    return {
      size(w, h, d) { W = w; H = h; cv.width = w * Math.min(d, 1.5); cv.height = h * Math.min(d, 1.5); const a = w / h, sh = 144, dh = 720, o = { half: true }; for (const x of [vel, pr, div, dye]) x?.free(); vel = G.pair(Math.round(sh * a), sh, o); pr = G.pair(Math.round(sh * a), sh, o); div = G.tex(Math.round(sh * a), sh, o); dye = G.pair(Math.round(dh * a), dh, o); for (let i = 0; i < 9; i++) q.push([.45 + Math.random() * .55, Math.random(), (Math.random() - .5) * 900, (Math.random() - .5) * 900, 3, .006]); },
      hue(h, d, b) { hue = h; dark = d; bg = b; }, tone: () => dark ? 'dark' : 'light', leave() {}, move(x, y, dx, dy) { idle = 0; q.push([x / W, 1 - y / H, dx * 11, -dy * 11, .8 + Math.min(2, Math.hypot(dx, dy) * .05), .00055]); }, tap(x, y) { for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; q.push([x / W + Math.cos(a) * .012, 1 - y / H + Math.sin(a) * .012, Math.cos(a) * 1300, Math.sin(a) * 1300, 1.6, .0011]); } },
      frame(t, dt) {
        idle += dt; if (idle > 1.5 && (sw += dt) > .8) { sw = 0; const a = t * .37, x = .7 + .24 * Math.cos(a), y = .5 + .36 * Math.sin(a * 1.31); q.push([x, y, Math.cos(a * 2.3) * 620, Math.sin(a * 1.7) * 620, 2.1, .0035]); }
        for (const s of q.splice(0)) put(s[0], s[1], s[2], s[3], colour().map(v => v * s[4]), s[5]); const px = [1 / vel.w, 1 / vel.h]; dt = Math.min(dt, .02);
        dv.use({ v: vel.read, px }); G.full(div); cu.use({ v: vel.read, d: div, px, dt }); G.full(vel.write); vel.swap(); dv.use({ v: vel.read, px }); G.full(div); for (let i = 0; i < 18; i++) { ps.use({ p: pr.read, d: div, px }); G.full(pr.write); pr.swap(); } gr.use({ p: pr.read, v: vel.read, px }); G.full(vel.write); vel.swap();
        adv.use({ v: vel.read, s: vel.read, px, dt, k: .35 }); G.full(vel.write); vel.swap(); adv.use({ v: vel.read, s: dye.read, px, dt, k: .16 }); G.full(dye.write); dye.swap(); show.use({ s: dye.read, px: [1.5 / dye.w, 1.5 / dye.h], bg, dark: dark ? 1 : 0 }); G.full(null);
      }, end: G.end,
    };
  } },
  currents: { label: 'Currents' },
};
WORLDS.names = ['rain', 'sky', 'ink', 'currents'];

/* Runs whichever world the current space uses; sleeps when the page is hidden or another app is in front. */
const World = (() => {
  const host = $('#start'), flow = $('#flow'); let name = '', w = null, cv = null, on = false, raf = 0, last = 0, t = 40, W = 0, H = 0, hue = 220, touched = 0, slow = 0, pace = 16, nap = '', doze = 0;
  const awake = () => on && !document.hidden && inFront();
  const colours = () => { const e = h('span', { style: { color: 'var(--page)', transition: 'none' } }); document.body.append(e); const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); c.fillStyle = getComputedStyle(e).color; c.fillRect(0, 0, 1, 1); e.remove(); return [...c.getImageData(0, 0, 1, 1).data.slice(0, 3)].map(v => v / 255); };
  function size() { const r = host.getBoundingClientRect(); if (!r.width || !w) return; W = r.width; H = r.height; w.size(W, H, Math.min(devicePixelRatio, 1.5)); }
  function tone() { const d = w ? w.tone() : ''; host.classList.toggle('t-dark', d === 'dark'); host.classList.toggle('t-light', d === 'light'); }
  function frame(now) { raf = 0; if (!w || !awake()) return; raf = requestAnimationFrame(frame); if (now - touched > 8000 && now - last < 30) return; const gap = Math.min(300, now - last); pace += (gap - pace) * .06; slow = pace > 65 ? slow + gap : 0; if (slow > 2500 && (!glide.test || api.strict)) { slow = 0; api.tooSlow = true; set('currents'); toast('This computer is a bit slow for that theme, so Glide picked a lighter one', { ic: 'palette', ms: 6000, key: 'world' }); return; } const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; t += dt; w.frame(t, dt); }
  // Nobody has seen the start page for a while: its pictures leave the graphics chip, and are back with the next new tab
  const rest = () => { if (on || !w) return; nap = w.tone() || 'none'; const a = cv, b = w; cv = w = null; a.remove(); b.end(); };
  const kick = () => { if (w && !raf && awake()) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  function set(n) {
    if (!WORLDS[n] || api.tooSlow) n = 'currents'; if (n === name && !nap) return; nap = ''; name = n; const old = cv, ow = w; w = cv = null;
    if (WORLDS[n].make) { try { cv = h('canvas.world'); w = WORLDS[n].make(cv); flow.after(cv); size(); api.tint(); if (W) for (let i = 0; i < (n === 'ink' ? 40 : 2); i++) w.frame(t += .016, .016); anim(cv, [{ opacity: 0 }, { opacity: 1 }], 700, 'ease'); } catch (e) { console.error('world', n, e.message); cv?.remove(); w = cv = null; } }
    host.classList.toggle('gl', !!w); host.dataset.world = name; tone(); Flow.run(on && !w); if (old) anim(old, [{ opacity: 1 }, { opacity: 0 }], 700, 'ease').onfinish = () => { old.remove(); ow.end(); }; touched = performance.now(); kick();
  }
  new ResizeObserver(size).observe(host); document.addEventListener('visibilitychange', kick); for (const n of ['focus', 'front']) addEventListener(n, () => { tone(); kick(); });
  const at = e => { const r = host.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }; let lx = null;
  host.addEventListener('pointermove', e => { touched = performance.now(); if (!w || CALM) return; const [x, y] = at(e); w.move(x, y, lx ? x - lx[0] : 0, lx ? y - lx[1] : 0); lx = [x, y]; }); host.addEventListener('pointerleave', () => { lx = null; w?.leave(); });
  host.addEventListener('pointerdown', e => { if (w && !e.target.closest('button,input,.omni')) w.tap(...at(e)); });
  const api = {
    set, where: (u, v) => w?.where?.(u, v), about: () => w?.about?.(), calm: () => w?.calm?.(), skip: s => w?.skip?.(s), get name() { return name; }, run(v) { on = v; clearTimeout(doze); if (v && nap) set(name); else if (!v) doze = setTimeout(rest, glide.test ? api.doze || 9e4 : 9e4); if (v && w) { size(); tone(); } Flow.run(v && !w); kick(); }, get resting() { return !!nap; }, tone: () => w ? w.tone() : nap && nap !== 'none' ? nap : '', page: colours, tint() { hue = +getComputedStyle(document.documentElement).getPropertyValue('--h') || 220; if (w) { w.hue(hue, matchMedia('(prefers-color-scheme: dark)').matches || PRIVATE, colours()); tone(); } Flow.tint(); if (typeof Glass !== 'undefined') Glass.push(); }, burst() { touched = performance.now(); if (w) w.tap(W * .74, H * .55); else Flow.burst(); },
  };
  return api;
})();
