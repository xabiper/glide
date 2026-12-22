'use strict';
// Six more living start pages. Same rules as worlds.js: drawn live, react to the pointer, stay calm and readable.
(() => {
  const R = Math.random, SOFT_BLEND = 1, ADD = 2;
  // x, y in page pixels; a = [x, y, size, angle], b = whatever the look needs
  const SPR = `#version 300 es
    layout(location=0) in vec4 a; layout(location=1) in vec4 b; out vec2 uv; out vec4 c; out vec2 at; uniform vec2 res;
    void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; uv=q; c=b; float s=sin(a.w),k=cos(a.w); vec2 p=(a.xy+vec2(q.x*k-q.y*s,q.x*s+q.y*k)*a.z)/res; at=vec2(p.x,1.-p.y); gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0.,1.); }`;
  // Trees: rows of pines on a line, with snow or without.
  const PINES = `float pines(vec2 p,float n,float seed,float lo,float hi,float e){ float a=0.,x=p.x*n; for(int k=-1;k<=1;k++){ float id=floor(x)+float(k),r=h11(id*1.7+seed),h=mix(lo,hi,r),cx=id+.5+(h11(id*2.3+seed*3.)-.5)*.8,u=(x-cx)/n,y=p.y/h; if(y<0.||y>=1.) continue; float w=h*.23*(1.-y)*(1.3-.75*fract(y*6.+r*.6))+.0012; a=max(a,1.-smoothstep(w-e,w+e,abs(u))); } return a; }
  `;
  // What every world shares: size, colour, a soft-following pointer, and rings from clicks.
  function base(cv, quality = .75) {
    const G = GLX(cv), B = { G, gl: G.gl, W: 1, H: 1, asp: 1, hue: 210, dark: true, x: .5, y: .5, tx: .5, ty: .5, on: 0, px: -999, py: -999, vx: 0, vy: 0, now: 0, rings: new Float32Array(12).fill(-99), ri: 0,
      ring(x, y) { B.rings.set([(x / B.W - .5) * B.asp, 1 - y / B.H, B.now], B.ri * 3); B.ri = (B.ri + 1) % 4; },
      step(t, dt) { B.now = t; const k = Math.min(1, dt * 2.6); B.x += (B.tx - B.x) * k; B.y += (B.ty - B.y) * k; B.vx *= Math.exp(-dt * 6); B.vy *= Math.exp(-dt * 6); },
      u: () => ({ res: [cv.width, cv.height], t: B.now, asp: B.asp, hue: B.hue, m: [B.x, B.y], ring: B.rings }),
      sprites(prog, spr, data, n, how, extra) { const { gl } = B; if (!n) return; G.to(null); gl.enable(gl.BLEND); how === ADD ? gl.blendFunc(gl.ONE, gl.ONE) : gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); prog.use({ res: [B.W, B.H], ...extra }); spr.draw(data, n); gl.disable(gl.BLEND); } };
    B.api = { size(w, h, d) { B.W = w; B.H = h; B.asp = w / h; const q = quality * Math.min(d, 1.6); cv.width = Math.ceil(w * q); cv.height = Math.ceil(h * q); B.sized?.(); }, hue(h, d) { B.hue = toHsl(h); B.dark = d; }, tone: () => 'dark',
      move(x, y, dx = 0, dy = 0) { B.tx = x / B.W; B.ty = 1 - y / B.H; B.px = x; B.py = y; B.vx = dx; B.vy = dy; B.on = 1; B.moved?.(x, y, dx, dy); }, leave() { B.tx = B.ty = .5; B.px = B.py = -999; B.on = 0; }, tap(x, y) { B.ring(x, y); B.tapped?.(x, y); }, end: G.end };
    return B;
  }
  const HEAD = 'uniform vec2 res,m; uniform float t,asp,hue; uniform vec3 ring[4]; ', DITHER = '+(h21(uv*res+fract(t)*61.)-.5)*.011';

  /* ---------- a quiet valley in the snow ---------- */
  WORLDS.snow = { label: 'Snow', h: 250, make(cv) {
    const B = base(cv, .8), { G } = B, back = G.prog(`${HEAD}${PINES}
      void main(){ float e=1.2/res.y,sx=(m.x-.5); vec2 p=vec2((uv.x-.5)*asp,uv.y); vec3 fog=hsl(hue-4.,.36,.46),c=mix(mix(fog,vec3(.86,.62,.62),.34),hsl(hue+14.,.5,.105),pow(clamp((uv.y-.3)*1.45,0.,1.),.62));
        vec2 mo=vec2(asp*.33,.83); float md=length(p-mo); c+=hsl(hue,.4,.7)*(.16*exp(-md*7.)); c=mix(c,vec3(.93,.94,.98)*(.9+.1*vn((p-mo)*60.)),1.-smoothstep(.036-e,.036+e,md));
        vec2 s=p*70.,si=floor(s); float st=step(.955,h21(si))*(1.-smoothstep(.05,.2,length(fract(s)-.3-.4*h22(si)))); c+=st*(.35+.3*sin(t*1.3+h21(si+3.)*40.))*smoothstep(.5,.9,uv.y);
        { float x=p.x+sx*.02,r=.37+.2*fbm(vec2(x*1.5+4.,2.))+.05*vn(vec2(x*7.,1.)),k=smoothstep(r+e,r-e,uv.y); float f=fbm(vec2(x*9.+uv.y*5.,uv.y*16.)),snow=smoothstep(.34,.6,f+(uv.y-r)*1.6+.16); vec3 q=mix(hsl(hue+4.,.32,.25),hsl(hue-6.,.3,.6),snow*.8); c=mix(c,mix(q,fog,.42+.5*smoothstep(.12,-.16,uv.y-r+.1)),k); }
        for(int i=0;i<4;i++){ float d=float(i)/3.,x=p.x+sx*(.03+d*.11)+float(i)*3.7,g=mix(.335,.075,pow(d,.85))+(.05-.01*d)*vn(vec2(x*(1.3+d),float(i)*4.))+.012*vn(vec2(x*6.,9.)); float side=i==3?smoothstep(.34,.95,abs(p.x)/asp*2.):1.;
          vec2 q=vec2(x,uv.y-g+.012); float a=pines(q,mix(26.,4.2,d),float(i)*13.+2.,mix(.035,.16,d)*side+.001,mix(.085,.44,d)*side+.002,e*1.3); vec3 tree=mix(fog*.78,hsl(hue+6.,.4,.055),.25+.75*d); float cap=pines(q+vec2(0.,-.006-.008*d),mix(26.,4.2,d),float(i)*13.+2.,mix(.035,.16,d)*side+.001,mix(.085,.44,d)*side+.002,e*1.3); tree=mix(tree,mix(fog,hsl(hue-4.,.3,.62),.45),(a-cap*a)*.62);
          c=mix(c,tree,a); float gr=smoothstep(g+e,g-e,uv.y); vec3 sn=mix(hsl(hue-4.,.34,.55),hsl(hue+4.,.38,.3),clamp((g-uv.y)*(3.+d*2.),0.,1.)); sn+=.05*(vn(vec2(x*5.,uv.y*30.))-.5); c=mix(c,mix(sn,fog,.5*(1.-d)),gr);
          if(i==2){ float cx=7.4+asp*.3,gc=mix(.335,.075,pow(d,.85))+(.05-.01*d)*vn(vec2(cx*(1.3+d),float(i)*4.))+.012*vn(vec2(cx*6.,9.)); vec2 h=vec2(x-cx,uv.y-gc-.004); float wall=step(abs(h.x),.052)*step(-.016,h.y)*step(h.y,.042),rf=step(0.,h.y-.036)*smoothstep(0.,.0015,.072-abs(h.x)-(h.y-.036)*1.25),ch=step(abs(h.x-.03),.007)*step(.04,h.y)*step(h.y,.1); vec2 w=vec2(abs(h.x)-.024,h.y-.014); float win=step(max(abs(w.x)-.0105,abs(w.y)-.0115),0.)*step(.0012,abs(w.x))*step(.0012,abs(w.y)),glow=exp(-length(h*vec2(1.,1.5))*15.); c=mix(c,hsl(hue,.3,.075),max(wall,ch)); c=mix(c,hsl(hue-6.,.3,.66)-.16*step(h.y-.036,.006),rf); c=mix(c,vec3(1.,.72,.36)*(.93+.07*sin(t*2.)),win*wall); c+=vec3(1.,.55,.22)*glow*.17;
            float sy=h.y-.1; if(sy>0.&&sy<.3){ float wx=h.x-.03-sy*.22-.03*sin(sy*16.-t*.7)*sy*4.; float sm=exp(-pow(wx/(.008+sy*.11),2.))*exp(-sy*9.)*(.5+.6*vn(vec2(wx*40.,sy*22.-t*.8))); c=mix(c,hsl(hue,.16,.6),clamp(sm*.55,0.,1.)); } }
        } c*=1.-.22*dot(uv-.5,uv-.5)*2.; o=vec4(c${DITHER},1); }`);
    const fl = G.prog(`in vec4 c; void main(){ float d=length(uv),a=(1.-smoothstep(c.y,1.,d))*c.x; o=vec4(vec3(.93,.95,1.)*a,a); }`, SPR), spr = G.sprites(8), D = new Float32Array(8 * 620), F = [];
    for (let i = 0; i < 560; i++) { const z = R() ** 1.7; F.push({ x: R(), y: R(), z, vx: 0, vy: 0, n: R() * 9, r: .8 + z * 2.6 + (R() < .02 ? 5 : 0) }); }
    B.tapped = (x, y) => { let k = 0; for (const f of F) { const dx = f.x * B.W - x, dy = f.y * B.H - y, d = Math.hypot(dx, dy) || 1; if (d < 190) { f.vx += dx / d * (190 - d) * 2.4; f.vy += dy / d * (190 - d) * 2.4 - 40; } else if (k < 34 && f.z < .45) { k++; const a = R() * 6.28; f.x = (x + Math.cos(a) * 6) / B.W; f.y = (y + Math.sin(a) * 6) / B.H; f.vx = Math.cos(a) * (60 + R() * 190); f.vy = Math.sin(a) * (60 + R() * 190) - 60; } } };
    return { ...B.api, frame(t, dt) { B.step(t, dt); back.use(B.u()); G.full(null); let n = 0; const wind = Math.sin(t * .17) * 15 + Math.sin(t * .43 + 1) * 7;
      for (const f of F) { const X = f.x * B.W, Y = f.y * B.H, dx = X - B.px, dy = Y - B.py, d = Math.hypot(dx, dy); if (d < 120) { const k = (1 - d / 120) * dt; f.vx += (B.vx * 26 + dx * 3.2) * k; f.vy += (B.vy * 26 + dy * 3.2) * k; } f.vx *= Math.exp(-dt * 1.9); f.vy *= Math.exp(-dt * 1.9); f.x += (wind * (.4 + f.z) + Math.sin(t * .9 + f.n) * 9 + f.vx) * dt / B.W; f.y += (16 + f.z * 46 + f.vy) * dt / B.H; if (f.y > 1.02) { f.y = -.02; f.x = R(); f.vx = f.vy = 0; } if (f.x > 1.02) f.x = -.02; if (f.x < -.02) f.x = 1.02; D.set([X, Y, f.r, 0, f.r > 5 ? .22 : .35 + f.z * .5, f.r > 5 ? .1 : .35, 0, 0], n++ * 8); }
      B.sprites(fl, spr, D, n, SOFT_BLEND); } };
  } };

  /* ---------- northern lights over a still lake ---------- */
  WORLDS.aurora = { label: 'Aurora', h: 165, make(cv) {
    const B = base(cv, .66), { G } = B, P = G.prog(`${HEAD}${PINES} uniform vec3 star;
      vec3 up(vec2 p,float soft){ vec3 c=mix(hsl(hue+38.,.55,.13),hsl(hue+62.,.6,.028),smoothstep(.28,.95,p.y)); if(soft<.5){ for(int k=0;k<2;k++){ vec2 s=p*(k==0?58.:110.),i=floor(s),r=h22(i+float(k)*17.); float b=step(.9,h21(i+5.))*(1.-smoothstep(.03,.17,length(fract(s)-.2-.6*r))); c+=b*(.45+.35*sin(t*(1.+r.x*2.)+r.y*40.))*vec3(.85,.93,1.)*(k==0?.9:.45); } }
        float mx=(m.x-.5)*asp; for(int i=0;i<4;i++){ float f=float(i),x=p.x*(1.+f*.22)+f*3.1,w=vn(vec2(x*1.25+t*.035,t*.05+f*5.))*1.7,b=.47+f*.075+.17*(vn(vec2(x*.85+w*.55,f*7.+t*.035))-.45)*2.+.045*exp(-pow((p.x-mx)*2.3,2.))*(m.y-.4),h=p.y-b; float ray=.3+.7*vn(vec2((p.x+w*.22)*(30.+f*7.)+f*9.,t*.42)); ray*=.25+.95*vn(vec2(x*2.3-t*.07,f*3.+t*.05)); for(int k=0;k<2;k++){ float a=t-ring[k].z; ray*=1.+1.1*exp(-pow((abs(p.x-ring[k].x)-a*.5)*7.,2.))*exp(-a*1.1); }
          float I=smoothstep(-.016,.024,h)*exp(-max(h,0.)*(4.6-f*.35))*ray; c+=mix(hsl(hue-6.,.82,.5),hsl(hue+118.,.62,.5),clamp(h*2.5-.06,0.,1.))*I*(.8-.13*f); }
        float a=(t-star.x)*1.2; if(a<1.){ vec2 q=p-star.yz-vec2(-.7,-.3)*a,d=normalize(vec2(.7,.3)); float l=dot(q,d); c+=(1.-smoothstep(0.,.003,abs(dot(q,vec2(-d.y,d.x)))))*smoothstep(.22,0.,l)*step(0.,l)*(1.-a)*1.2; }
        for(int i=0;i<2;i++){ float f=float(i),r=.335-f*.03+(.15-f*.07)*fbm(vec2((p.x+(m.x-.5)*.03*(f+1.))*(1.5+f*1.3)+f*8.+1.,3.)),e=1.6/res.y; vec3 q=mix(hsl(hue+40.,.4,.085),hsl(hue+46.,.5,.03),f); if(i==0){ float sn=smoothstep(.46,.6,fbm(vec2(p.x*11.+p.y*6.,p.y*17.))+(p.y-r)*2.1+.16); q=mix(q,hsl(hue+12.,.3,.24),sn*.8); } c=mix(c,q,smoothstep(r+e,r-e,p.y)); }
        float tr=pines(vec2(p.x+(m.x-.5)*.08+5.,p.y-.293),21.,4.,.022,.075,1.5/res.y); c=mix(c,hsl(hue+44.,.5,.018),tr); return c; }
      void main(){ vec2 p=vec2((uv.x-.5)*asp,uv.y); float L=.3; vec3 c; if(uv.y>L) c=up(p,0.); else { float d=(L-uv.y)/L; vec2 q=vec2(p.x,2.*L-uv.y); float z=1./(d+.06); vec2 w=vec2(vn(vec2(p.x*z*.9,z*3.+t*.25)),vn(vec2(p.x*z*2.6+4.,z*7.-t*.4)))-.5; q.x+=w.x*.02*(1.+d*3.); q.y+=(w.x*.03+w.y*.016)*(.4+d*2.4); float rip=0.; for(int i=0;i<4;i++){ float a=t-ring[i].z; if(a>5.||ring[i].y>L) continue; float r=length((p-ring[i].xy)*vec2(1.,2.7)); rip+=sin(r*85.-a*13.)*exp(-pow((r-a*.2)*9.,2.))*exp(-a*.95); } q+=vec2(.4,1.)*rip*.022; vec3 r=vec3(0); for(int k=0;k<3;k++) r+=up(q+vec2(0.,float(k)*.011*(.3+d*1.6)),1.)/3.; c=r*mix(.8,.5,d)+hsl(hue+40.,.5,.02)+rip*.035*hsl(hue,.5,.6); c+=hsl(hue,.5,.5)*.1*exp(-abs(uv.y-L)*150.); }
        c=c/(1.+max(0.,max(c.r,max(c.g,c.b))-.62)*.7); o=vec4(c${DITHER},1); }`); let star = [-9, 0, 0], far = 0;
    B.moved = (x, y, dx, dy) => { far += Math.hypot(dx, dy); if (y > B.H * .71 && far > 70) { far = 0; B.ring(x, y); } }; B.tapped = (x, y) => { if (y < B.H * .5) star = [B.now, (x / B.W - .5) * B.asp + .1, 1 - y / B.H + .04]; };
    return { ...B.api, frame(t, dt) { B.step(t, dt); P.use({ ...B.u(), star }); G.full(null); } };
  } };

  /* ---------- under the sea, with a shoal that minds your pointer ---------- */
  WORLDS.ocean = { label: 'Ocean', h: 222, make(cv) {
    const B = base(cv, .7), { G } = B, back = G.prog(`${HEAD}
      float cau(vec2 q){ vec2 w=vec2(vn(q*1.3+t*.22),vn(q*1.3+7.-t*.19)); float a=1.-abs(2.*vn(q*2.1+w*1.7+t*.1)-1.),b=1.-abs(2.*vn(q*3.3-w*1.5-t*.13+9.)-1.); return pow(a*b,3.2)*2.3; }
      float kelp(vec2 p,float n,float seed,float tall,out float sh){ float a=0.; sh=0.; float x=p.x*n; for(int k=-1;k<=1;k++){ float id=floor(x)+float(k),r=h11(id*1.31+seed); if(r<.32) continue; float h=tall*(.45+.75*r),y=p.y/h; if(y<0.||y>1.) continue; float cx=(id+.5+(h11(id+seed*7.)-.5)*.6)/n+sin(y*4.2+t*.62+id*1.7)*.026*y*(1.+tall)+sin(t*.3+id)*.02*y*y,u=p.x-cx; float side=sign(u),L=(.017+tall*.034)*(.55+.45*r)*(1.-y*.62),au=abs(u),v=y*(8.+tall*13.)-au/L*.95+side*.25+r,lf=fract(v)-.5,le=clamp(1.-au/L,0.,1.),lw=.3*pow(le,.6)*step(.02,y); float g=max((1.-smoothstep(lw-.05,lw+.04,abs(lf)))*step(au,L),1.-smoothstep(.0014,.0034,au)); if(g>a){ a=g; sh=y*.55+.45*(1.-le)+.25*lf; } } return a; }
      void main(){ vec2 p=vec2((uv.x-.5)*asp,uv.y); float px=(m.x-.5); vec3 deep=hsl(hue+12.,.72,.075),mid=hsl(hue+2.,.76,.24),top=hsl(hue-16.,.72,.52); vec3 c=mix(deep,mid,smoothstep(.0,.62,uv.y)); c=mix(c,top,pow(smoothstep(.42,1.12,uv.y),1.7));
        vec2 q=p-vec2(asp*.12+px*.1,1.42); float an=atan(q.x,-q.y),s=vn(vec2(an*13.+t*.1,t*.13))*.65+vn(vec2(an*29.-t*.16,4.+t*.09))*.35; float sh=pow(smoothstep(.36,.86,s),1.5)*smoothstep(.05,1.05,uv.y); c+=hsl(hue-22.,.6,.62)*sh*.34; float sf=smoothstep(.9,1.,uv.y+.02*vn(vec2(p.x*4.,t*.4))); c+=hsl(hue-24.,.5,.7)*sf*cau(vec2(p.x*2.6,uv.y*9.))*.55;
        { float x=p.x+px*.03,r=.15+.17*fbm(vec2(x*1.4+3.,7.))+.05*vn(vec2(x*6.,2.)); c=mix(c,mix(mid,deep,.62),smoothstep(r+.006,r-.006,uv.y)*.75); } float sk;
        { float a=kelp(vec2(p.x+px*.05+2.,uv.y-.05),9.,3.,.42*smoothstep(.12,.8,abs(p.x)/asp*2.)+.04,sk); c=mix(c,mix(deep,hsl(hue-46.,.5,.2),.35+.4*sk),a*.75); }
        float g=.105+.035*vn(vec2((p.x+px*.09)*1.7,3.))+.012*vn(vec2(p.x*7.,1.)); if(uv.y<g+.004){ float z=.12/(g-uv.y+.035); vec2 w=vec2((p.x+px*.09)*z,z*1.6); vec3 sd=mix(hsl(hue-14.,.42,.34),hsl(hue+4.,.55,.13),clamp((g-uv.y)*6.,0.,1.)); sd*=.86+.24*vn(w*vec2(5.,14.)); sd+=hsl(hue-24.,.45,.55)*cau(w*1.15)*.36; c=mix(c,sd,smoothstep(g+.004,g-.004,uv.y)); }
        { float a=kelp(vec2(p.x+px*.12+7.,uv.y+.03),5.5,11.,.78*smoothstep(.42,1.,abs(p.x)/asp*2.)+.02,sk); c=mix(c,mix(deep*.55,hsl(hue-60.,.5,.17),.2+.55*sk),a); }
        vec2 d=p*24.+vec2(t*.13,t*.2),i=floor(d); c+=step(.93,h21(i))*(1.-smoothstep(.02,.11,length(fract(d)-.2-.6*h22(i))))*.13; c*=1.-.3*dot(uv-.5,uv-.5); o=vec4(c${DITHER},1); }`);
    const fishP = G.prog(`in vec4 c; in vec2 at; uniform float hue; void main(){ vec3 sea=mix(hsl(hue+8.,.74,.14),hsl(hue-12.,.7,.42),at.y);
        if(c.w>.5){ float d=length(uv),a=smoothstep(.62,.95,d)*(1.-smoothstep(.95,1.,d)); a=a*.42+(1.-smoothstep(.08,.2,length(uv-vec2(-.35,-.4))))*.6; o=vec4(vec3(.85,.95,1.)*a,a)*c.z; return; }
        vec2 q=uv; q.y+=sin(q.x*2.6+c.x)*.13*smoothstep(.55,-1.,q.x); float x=(q.x+.12)/.84,b=.36*pow(max(0.,1.-x*x),.72)*(1.+.22*x); float a=1.-smoothstep(b-.05,b+.03,abs(q.y)); a*=step(-.96,q.x); float tl=(-.56-q.x)*.92,tail=step(q.x,-.56)*step(-1.,q.x)*(1.-smoothstep(tl-.04,tl+.04,abs(q.y)))*step(.12*smoothstep(-.8,-1.,q.x),abs(q.y)+.04); float fin=step(0.,-q.y-b+.04)*step(abs(q.x+.02),.24)*(1.-smoothstep(0.,.05,-q.y-b-.13+abs(q.x+.02)*.6)); float A=max(max(a,tail),fin*.8); if(A<.02) discard;
        float bel=smoothstep(-.28,.3,q.y); vec3 k=mix(hsl(hue+6.,.5,.2),mix(hsl(hue-18.,.3,.8),vec3(1.,.72,.42),c.y),bel*.85); k+=.2*(1.-smoothstep(0.,.05,abs(q.y+.02)))*step(-.5,q.x); k=mix(k,vec3(.03),(1.-smoothstep(.045,.075,length(q-vec2(.5,-.05))))); k=mix(sea,k,c.z); o=vec4(k*A,A); }`, SPR), spr = G.sprites(8), D = new Float32Array(8 * 260), F = [], U = []; let food = null;
    for (let i = 0; i < 118; i++) { const z = .35 + R() * .65; F.push({ x: R(), y: .25 + R() * .5, vx: 30, vy: 0, z, n: R() * 6.3, s: (i % 19 ? 7.5 : 19) * (.55 + z * .75), w: i % 19 ? R() * .35 : .9, g: i % 3 }); } F.sort((a, b) => a.z - b.z); for (let i = 0; i < 46; i++) U.push({ x: R(), y: R() * 1.1, r: 1.3 + R() ** 3 * 6, n: R() * 9 });
    B.tapped = (x, y) => { food = { x, y, t: B.now }; for (let i = 0; i < 9; i++) { const u = U[Math.floor(R() * U.length)]; u.x = (x + (R() - .5) * 26) / B.W; u.y = (y + (R() - .5) * 20) / B.H; } };
    return { ...B.api, frame(t, dt) { B.step(t, dt); back.use(B.u()); G.full(null); let n = 0; const W = B.W, H = B.H; if (food && t - food.t > 5) food = null;
      for (const u of U) { u.y -= (18 + u.r * 7) * dt / H; if (u.y < -.02) { u.y = 1.03; u.x = R(); } D.set([u.x * W + Math.sin(t * 1.4 + u.n) * 5, u.y * H, u.r, 0, 0, 0, .5, 1], n++ * 8); }
      const goal = [0, 1, 2].map(g => [W * (.55 + .4 * Math.sin(t * .11 + g * 2.1)), H * (.45 + .25 * Math.sin(t * .17 + g * 1.3))]), mid = [[0, 0, 0, 0, 1e-6], [0, 0, 0, 0, 1e-6], [0, 0, 0, 0, 1e-6]]; for (const f of F) { const k = mid[f.g]; k[0] += f.x * W; k[1] += f.y * H; k[2] += f.vx; k[3] += f.vy; k[4]++; }
      for (let i = 0; i < F.length; i++) { const f = F[i], k = mid[f.g], X = f.x * W, Y = f.y * H; let ax = (goal[f.g][0] - X) * .16 + (k[0] / k[4] - X) * .12 + (k[2] / k[4] - f.vx) * .7, ay = (goal[f.g][1] - Y) * .16 + (k[1] / k[4] - Y) * .12 + (k[3] / k[4] - f.vy) * .7; for (let j = i % 3; j < F.length; j += 3) { if (j === i) continue; const o2 = F[j], dx = X - o2.x * W, dy = Y - o2.y * H, d2 = dx * dx + dy * dy; if (d2 < 900 && d2 > .01) { ax += dx / d2 * 520; ay += dy / d2 * 520; } } ax += Math.sin(t * 1.1 + f.n * 5) * 26; ay += Math.cos(t * .9 + f.n * 7) * 20;
        if (food) { const dx = food.x - X, dy = food.y - Y, d = Math.hypot(dx, dy) || 1; if (d < 620) { ax += dx / d * 190; ay += dy / d * 190; } } else { const dx = X - B.px, dy = Y - B.py, d = Math.hypot(dx, dy) || 1; if (d < 150) { ax += dx / d * (150 - d) * 9; ay += dy / d * (150 - d) * 9; } } if (Y < H * .1) ay += 120; if (Y > H * .84) ay -= 160; f.vx += ax * dt; f.vy += ay * dt; f.vy *= Math.exp(-dt * .7); const v = Math.hypot(f.vx, f.vy) || 1, lim = clamp(v, 26, 230), slow = v > 90 ? Math.exp(-dt * 1.1) : 1; f.vx *= lim / v * slow; f.vy *= lim / v * slow; f.x += f.vx * dt / W; f.y += f.vy * dt / H; f.n += dt * (3 + v * .075); const left = f.vx < 0; f.face ??= left ? -1 : 1; f.face += ((left ? -1 : 1) - f.face) * Math.min(1, dt * 5);
        const an = Math.atan2(f.vy, Math.abs(f.vx)) * .7; D.set([f.x * W, f.y * H, f.s, left ? Math.PI - an : an, f.n * 2, f.w, .4 + f.z * .6, 0], n++ * 8); if (left) { D[(n - 1) * 8 + 5] = f.w; } }
      B.sprites(fishP, spr, D, n, SOFT_BLEND, { hue: B.hue }); } };
  } };

  /* ---------- a warm field at night, full of fireflies ---------- */
  WORLDS.fireflies = { label: 'Fireflies', h: 135, make(cv) {
    const B = base(cv, .74), { G } = B, back = G.prog(`${HEAD} uniform vec4 fly[10];
      float grass(vec2 p,float n,float seed,float tall,out float tip){ float a=0.,x=p.x*n; tip=0.; for(int k=-2;k<=2;k++){ float id=floor(x)+float(k),r=h11(id*1.17+seed),h=tall*(.45+.75*r),y=p.y/h; if(y<0.||y>1.) continue; float cx=(id+.5)/n,mx=(m.x-.5)*asp,push=exp(-pow((cx-mx)*5.,2.))*smoothstep(.55,.05,m.y)*sign(cx-mx+.0001),b=(h11(id*3.1+seed)-.5)*.9+.35*sin(t*.8+cx*3.+seed)+.16*sin(t*2.1+id)+push*1.5; float u=p.x-cx-b*h*.42*y*y,w=.0042*(9./n+.35)*(1.-y*.92); float g=1.-smoothstep(w-.0009,w+.0011,abs(u)); if(g>a){ a=g; tip=y; } } return a; }
      void main(){ vec2 p=vec2((uv.x-.5)*asp,uv.y); float px=(m.x-.5),e=1.5/res.y; vec3 c=mix(hsl(hue+46.,.42,.2),hsl(hue+82.,.52,.05),smoothstep(.26,.95,uv.y)); c=mix(c,hsl(44.,.5,.34),.3*exp(-abs(uv.y-.3)*8.)); vec2 mo=vec2(asp*.31,.8); float md=length(p-mo),cr=length(p-mo-vec2(.017,.009)); c+=hsl(50.,.4,.55)*.13*exp(-md*6.); c=mix(c,vec3(.98,.94,.82),(1.-smoothstep(.034-e,.034+e,md))*smoothstep(.031-e,.031+e,cr));
        vec2 s=p*64.,i=floor(s),r=h22(i); c+=step(.93,h21(i+2.))*(1.-smoothstep(.03,.17,length(fract(s)-.2-.6*r)))*(.4+.3*sin(t*(1.+r.x)+r.y*30.))*smoothstep(.42,.85,uv.y)*vec3(1.,.97,.88);
        for(int k=0;k<3;k++){ float f=float(k),x=p.x+px*(.02+f*.03)+f*5.,rr=.35-f*.055+(.09-.012*f)*vn(vec2(x*(1.7+f),f))+(.028+f*.006)*fbm(vec2(x*(11.+f*4.),f*3.)); c=mix(c,mix(hsl(hue+38.,.36,.135),hsl(hue+24.,.46,.04),f*.5),smoothstep(rr+e*1.5,rr-e*1.5,uv.y)); float mist=vn(vec2(x*1.5-t*.045,uv.y*6.+f))*exp(-pow((uv.y-.24+f*.03)*9.,2.)); c=mix(c,hsl(hue+30.,.24,.3),mist*.3); }
        for(int k=0;k<4;k++){ float f=float(k)/3.,tp; float a=grass(vec2(p.x+px*(.05+f*.12)+float(k)*2.3,uv.y+.02+f*.035),mix(34.,11.,f),float(k)*5.+1.,mix(.17,.36,f)*(k==3?.45+.75*smoothstep(.3,1.,abs(p.x)/asp*2.):1.),tp); vec3 g=mix(hsl(hue+12.,.44,.1),hsl(hue+22.,.5,.022),f)*(.65+.75*tp); for(int j=0;j<10;j++){ float d=length(p-fly[j].xy); g+=vec3(.95,.82,.3)*fly[j].z*exp(-d*13.)*.26*(1.-f*.35); } c=mix(c,g,a); }
        c*=1.-.3*dot(uv-.5,uv-.5); o=vec4(c${DITHER},1); }`);
    const lit = G.prog(`in vec4 c; void main(){ float d=length(uv); float core=1.-smoothstep(.07,.15,d),halo=pow(max(0.,1.-d),2.6); o=vec4((vec3(1.,.96,.62)*core*.95+vec3(.86,.78,.2)*halo*.4)*c.x,0.); }`, SPR), spr = G.sprites(8), N = 84, D = new Float32Array(8 * N), F = [], near = new Float32Array(40);
    for (let i = 0; i < N; i++) F.push({ x: R(), y: .42 + R() * .52, vx: 0, vy: 0, n: R() * 99, p: .5 + R() * .9, r: 9 + R() * 12 });
    B.tapped = (x, y) => { for (const f of F) { const dx = f.x * B.W - x, dy = f.y * B.H - y, d = Math.hypot(dx, dy) || 1; if (d < 330) { f.vx += dx / d * (330 - d) * 1.5; f.vy += dy / d * (330 - d) * 1.5; f.n = 0; } } };
    return { ...B.api, frame(t, dt) { B.step(t, dt); let n = 0; for (const f of F) { const X = f.x * B.W, Y = f.y * B.H; let ax = Math.sin(t * .53 + f.n * 3.1) * 26 + Math.sin(t * 1.3 + f.n) * 15, ay = Math.cos(t * .61 + f.n * 2.3) * 21 + (B.H * (.62 + .2 * Math.sin(f.n * 7)) - Y) * .06; const dx = B.px - X, dy = B.py - Y, d = Math.hypot(dx, dy); if (d < 300) { const k = d > 60 ? .34 : -.5; ax += dx * k; ay += dy * k; } f.vx += ax * dt; f.vy += ay * dt; f.vx *= Math.exp(-dt * .95); f.vy *= Math.exp(-dt * .95); f.x += f.vx * dt / B.W; f.y += f.vy * dt / B.H; if (f.x < -.03) f.x = 1.03; if (f.x > 1.03) f.x = -.03; const w = Math.sin(t * f.p * 1.5 + f.n * 5); f.b = .1 + .9 * smooth(-.15, .75, w); if (n < 10) near.set([(f.x - .5) * B.asp, 1 - f.y, f.b, 0], n * 4); D.set([X, Y, f.r, 0, f.b, 0, 0, 0], n++ * 8); }
      back.use({ ...B.u(), fly: near }); G.full(null); B.sprites(lit, spr, D, n, ADD); } };
  } };
  const smooth = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

  /* ---------- a spiral galaxy you can tilt ---------- */
  WORLDS.galaxy = { label: 'Galaxy', h: 292, make(cv) {
    const B = base(cv, 1), { G } = B, back = G.prog(`${HEAD}
      uniform vec2 tilt,mid; void main(){ vec2 p0=vec2((uv.x-.5)*asp,uv.y-.5),p=p0+(m-.5)*-.03; vec3 c=hsl(hue-24.,.6,.022); float n=fbm(p*1.7+vec2(3.,t*.008)),k=fbm(p*3.1+n*1.6+vec2(t*.006,9.)); c+=hsl(hue-30.+40.*k,.62,.3)*pow(max(0.,n-.3),1.8)*.85; c+=hsl(hue+44.,.6,.3)*pow(max(0.,k-.42),2.)*.8;
        for(int j=0;j<3;j++){ float f=float(j); vec2 s=(p+(m-.5)*-.02*f)*(26.+f*34.),i=floor(s),r=h22(i+f*19.); float b=step(.88,h21(i+f*7.)),z=.02+.1*pow(h21(i+3.),5.); c+=b*(1.-smoothstep(z,z+.09,length(fract(s)-.2-.6*r)))*(.55+.3*sin(t*(.5+r.x*1.6)+r.y*50.))*mix(vec3(.75,.85,1.),vec3(1.,.87,.74),r.x)*(1.-f*.26); }
        vec2 q=p0-mid; q=vec2(.94*q.x+.34*q.y,-.34*q.x+.94*q.y); float sn=sin(tilt.y),cs=cos(tilt.y),Z=-q.y*2.3/(1.72*sn+q.y*cs),X=q.x*(2.3+Z*cs)/1.72,r=length(vec2(X,Z))+.004,a=atan(Z,X)-t*.03+2.05*log(r/.09),nn=fbm(vec2(X,Z)*7.+3.),arm=pow(.5+.5*cos(2.*a+(nn-.5)*1.5),2.2); float fall=exp(-r*2.7)*smoothstep(.02,.26,r)*(1.-smoothstep(.85,1.25,r));
        c+=(mix(hsl(hue-62.,.7,.52),hsl(hue+8.,.6,.46),clamp(r*1.1,0.,1.))*arm*(.35+1.1*nn)+hsl(hue-40.,.4,.3)*.2)*fall*.85; float lane=pow(.5+.5*cos(2.*a+1.25+(nn-.5)*2.4),7.)*smoothstep(.07,.2,r)*(1.-smoothstep(.5,.9,r)); c*=1.-lane*.62; c+=vec3(1.,.8,.52)*(exp(-r*r*46.)*.62+exp(-r*8.)*.3); o=vec4(c${DITHER},1); }`);
    const vs = `#version 300 es
      layout(location=0) in vec4 a; layout(location=1) in vec4 b; out vec2 uv; out vec4 c; uniform vec2 res,tilt,mid; uniform float t,asp,wave,wt,dpr;
      void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; uv=q; float an=a.y+t*.03,w=wt<6.?exp(-pow((a.x-wt*.36)*6.,2.))*exp(-wt*.7):0.; vec3 p=vec3(cos(an)*a.x,a.z+w*.13*sin(a.w*6.),sin(an)*a.x); float s=sin(tilt.y),k=cos(tilt.y); p.xy=mat2(cos(tilt.x),sin(tilt.x),-sin(tilt.x),cos(tilt.x))*p.xy; p.yz=vec2(p.y*k-p.z*s,p.y*s+p.z*k); float z=2.3+p.z; vec2 P=p.xy*1.72/z; P=P*mat2(.94,-.34,.34,.94)+mid; float size=max(b.w*2.3/z,.85*dpr/res.y*1.); vec2 g=(P+q*size); gl_Position=vec4(g.x/asp*2.,g.y*2.,0.,1.); c=vec4(b.rgb*(1.+w*1.6)*clamp(2.3/z,.5,1.5),b.w); }`;
    const dot = G.prog(`in vec4 c; void main(){ float d=length(uv),big=smoothstep(.012,.03,c.w),a=mix(pow(max(0.,1.-d),1.5)*1.5,pow(max(0.,1.-d),2.2),big); o=vec4(c.rgb*a,0.); }`, vs), N = 9000, D = new Float32Array(8 * N), gauss = () => (R() + R() + R() + R() - 2) / 1.15; let tapAt = -99, last = -1, spr = G.sprites(8);
    const rgb = (h, s, l) => { const f = n => { const k = (n + (((h % 360) + 360) % 360) / 30) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0), f(8), f(4)]; };
    const fill = () => { last = B.hue; for (let i = 0; i < N; i++) { const core = i < 2300, dust = i > N - 420, u = R(); let r = core ? Math.abs(gauss()) * .17 + .004 : .11 + u ** 1.15 * .95, an; if (core) an = R() * 6.283; else { const arm = i % 2 * Math.PI + (i % 9 === 0 ? R() * 6.283 : 0); an = arm - Math.log(r / .09) * 2.05 + gauss() * (.3 + .05 / r) * .62; } const h = core ? gauss() * .07 * (1 - Math.min(1, r * 2.6)) : gauss() * .014, b = dust ? .035 : core ? .34 : .2 + R() ** 5 * .75, hot = R() < .07, col = core ? rgb(34 + R() * 12, .75, .72) : hot ? rgb(B.hue + 52, .8, .68) : rgb(B.hue - 56 + r * 40 + R() * 22, .68, .7 - r * .1); D.set([r, an, h, R(), ...col.map(v => v * b * (core ? 1 : 1.12 - r * .5)), dust ? .035 + R() * .05 : .0017 + R() ** 12 * .0062], i * 8); } };
    B.tapped = () => { tapAt = B.now; };
    return { ...B.api, frame(t, dt) { B.step(t, dt); if (Math.abs(last - B.hue) > .5) fill(); const tilt = [0, 1. + (B.y - .5) * -.5 + (B.x - .5) * .16 + Math.sin(t * .06) * .04], mid = [B.asp * .15 + (B.x - .5) * .04, .03]; back.use({ ...B.u(), tilt, mid }); G.full(null); B.sprites(dot, spr, D, N, ADD, { tilt, mid, t, asp: B.asp, wt: t - tapAt, dpr: cv.height / B.H, res: [cv.width, cv.height] }); } };
  } };

  /* ---------- cherry trees in full bloom: real photographs (CC0, see ui/media/CREDITS.txt), brought to life ---------- */
  const bloom = kind => cv => {
    const B = base(cv, 1), { G, gl } = B, P = {}, day = kind === 'day' ? 1 : 0; let lit = -1, shown = 0, shake = 0, gx = 0, gy = 0;
    const back = G.prog(`${HEAD} uniform sampler2D pd,nd,pn,nn; uniform float day,lit,shown,shake,pic; uniform vec2 gust;
      // the photo fills the page from its right side, where the flowers are
      vec2 fit(vec2 u){ float k=asp/pic; vec2 s=k>1.?vec2(1.,1./k):vec2(k,1.); s*=.93; return vec2(.985-(1.-u.x)*s.x,.5+(u.y-.5)*s.y); }
      vec3 see(sampler2D p,sampler2D n,vec2 u,out float near){ vec2 q=fit(u),mo=m-.5; near=texture(n,q).r; near=max(near,texture(n,q+vec2(.012,0.)).r*.9); float out2=1.-q.x;
        vec2 a=vec2(sin(t*.55+q.y*2.6)+.5*sin(t*1.25+q.x*5.),.8*sin(t*.7+q.x*3.4)+.4*sin(t*1.6+q.y*6.))*(.0011+.0042*out2); // boughs, swinging from the right edge
        vec2 f=(vec2(vn(q*15.+vec2(t*.9,0.)),vn(q*15.+vec2(7.,t*1.05)))-.5)*(.0024+.011*shake); // petals, each a little on its own
        float d=length((uv-m)*vec2(asp,1.)); vec2 g=gust*exp(-d*d*16.); 
        return textureLod(p,q-mo*vec2(.008,.006)-(mo*vec2(.016,.012)+a+f+g)*near,0.).rgb; }
      void main(){ float nd1=0.,nd2=0.; vec3 a=vec3(0.),b=vec3(0.);
        if(day>.001){ a=see(pd,pn,uv,nd1); float bg=1.-nd1; a*=1.+bg*.1*(vn(uv*vec2(asp,1.)*2.6+vec2(t*.05,-t*.035))-.5); vec2 l=(uv-vec2(-.12,1.16))*vec2(asp,1.); float an=atan(l.y,l.x),ray=vn(vec2(an*7.+t*.03,1.))*.7+vn(vec2(an*15.-t*.04,5.))*.3; a+=vec3(1.,.93,.84)*smoothstep(.3,.95,ray)*exp(-length(l)*.7)*.17; float calm=smoothstep(.72,.16,uv.x)*smoothstep(.05,.3,uv.y)*smoothstep(.95,.7,uv.y),co=smoothstep(.72,.9,uv.x)*smoothstep(.9,.985,uv.y); a=mix(a,vec3(.995,.955,.965),.42*max(calm,co)); }
        if(day<.999){ b=see(nd,nn,uv,nd2); float lum=dot(b,vec3(.3,.59,.11)); vec3 far=mix(vec3(lum),b,.72)*vec3(.5,.47,.6)*(.55+.35*uv.x)*mix(1.,1.55,lit); vec3 nr=b*vec3(.97,.9,.98)*(.66+.36*smoothstep(.35,1.,uv.x)); b=mix(far,nr,smoothstep(.1,.62,nd2)); b+=vec3(.16,.09,.17)*.35*exp(-length((uv-vec2(1.02,.92))*vec2(asp,1.))*1.7); b*=1.-.3*smoothstep(.55,0.,uv.y)*smoothstep(.75,.1,uv.x); b*=1.-.5*smoothstep(.74,.3,uv.x)*smoothstep(.2,.32,uv.y)*smoothstep(.62,.5,uv.y)*mix(.55,1.,smoothstep(.44,.38,uv.y)); b*=1.-.42*smoothstep(.72,.9,uv.x)*smoothstep(.88,.985,uv.y); }
        vec3 c=mix(b,a*mix(vec3(.87,.85,.87),vec3(1.),lit),day); c=mix(mix(vec3(.085,.07,.09),vec3(.93,.89,.91),day),c,shown); o=vec4(c${DITHER},1); }`);
    // one petal: narrow where it held on, wide and notched at the tip, turning over as it falls
    const pet = G.prog(`in vec4 c; uniform float hue,day; void main(){ float turn=cos(c.x),face=abs(turn)*.86+.14,bl=c.z; vec2 q=vec2(uv.x/face,uv.y)*1.06; q.x+=(.16*q.y*q.y-.05)*sin(c.x)/face; float l=clamp(q.y*.5+.5,0.,1.),w=.66*pow(max(sin(3.1416*pow(l,1.4)),0.),.72)+.03*(1.-l); float n=.955-.17*(1.-smoothstep(0.,.2,abs(q.x)))-.05*q.x*q.x; float e=.035+bl*.5,a=(1.-smoothstep(w-e,w+e*.35,abs(q.x)))*(1.-smoothstep(n-e,n+e*.35,l))*smoothstep(-.02,.05+bl*.3,l); if(a<.006) discard;
      float s=q.x/max(w,.05),vein=.5+.5*sin(s*19.+sin(l*7.)*.6); vec3 tip=mix(vec3(.86,.7,.77),vec3(1.,.88,.91),day),root=mix(vec3(.72,.36,.5),vec3(.93,.53,.67),day); vec3 k=mix(root,tip,smoothstep(.02,.62,l)); k*=.95+.05*mix(1.,vein,smoothstep(.1,.5,l)*(1.-bl)); k*=.86+.16*(turn*.5+.5)+.07*s*sign(turn); k=mix(k,root,.12*smoothstep(.6,1.,abs(s))); o=vec4(k,1.)*a*c.y; }`, SPR);
    const spr = G.sprites(8), F = [], D = new Float32Array(8 * 260), R2 = () => R() - .5;
    const drop = (f, y) => { const fromTree = R() < .7; f.x = fromTree ? .42 + R() * .62 : R() * 1.2; f.y = y ?? (fromTree ? .02 + R() * .5 : -.08); f.vx = -12; f.vy = 6; f.age = 0; };
    // a few big ones close to the eye and out of focus, most in the middle, small ones far away
    for (let i = 0; i < 118; i++) { const near = i < 7, far = i > 66, f = { a: R() * 6.3, c: R() * 6.3, n: R() * 9, sp: R2(), z: near ? 2.3 + R() : far ? .4 + R() * .25 : .75 + R() * .5, r: near ? 26 + R() * 20 : far ? 4 + R() * 2.4 : 8 + R() * 7, bl: near ? .85 : far ? .3 : R() * .1, o: near ? .5 : far ? .75 : 1 }; drop(f, R()); f.age = 3; F.push(f); }
    F.sort((a, b) => a.z - b.z);
    const load = async k => { if (P[k]) return; P[k] = { state: 1 }; try { const [pic, near] = await Promise.all([picture(`blossom-${k}.jpg`), picture(`blossom-${k}-near.jpg`)]), put = (b, mip) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, b); if (mip) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT); b.close(); return x; }; P.pic = pic.width / pic.height; P[k] = { tex: put(pic, true), near: put(near) }; } catch (e) { console.error('blossom', e.message); } };
    B.moved = (x, y, dx, dy) => { gx += clamp(dx, -40, 40) * .0004; gy -= clamp(dy, -40, 40) * .0004; };
    B.tapped = (x, y) => { shake = 1; let k = 0; for (const f of F) { if (f.z > 2 || k++ > 34) continue; const a = R() * 6.28, v = 50 + R() * 230; f.x = (x + Math.cos(a) * 8) / B.W; f.y = (y + Math.sin(a) * 8) / B.H; f.vx = Math.cos(a) * v; f.vy = Math.sin(a) * v - 60; f.age = 1; } };
    return { ...B.api, tone: () => day ? 'light' : 'dark', frame(t, dt) {
      B.step(t, dt); load(kind); const p = P[kind]?.tex && P[kind], to = day || !B.dark ? 1 : 0; lit = lit < 0 ? to : lit + (to - lit) * Math.min(1, dt * 3);
      if (p) { shown += (1 - shown) * Math.min(1, dt * 4.5); if (shown > .996) shown = 1; }
      shake *= Math.exp(-dt * 1.5); gx *= Math.exp(-dt * 3.4); gy *= Math.exp(-dt * 3.4); gx = clamp(gx, -.012, .012); gy = clamp(gy, -.012, .012);
      if (!p) { gl.clearColor(...(day ? [.93, .89, .91] : [.085, .07, .09]), 1); G.to(null); gl.clear(gl.COLOR_BUFFER_BIT); gl.clearColor(0, 0, 0, 0); return; }
      back.use({ ...B.u(), pd: p.tex, pn: p.near, nd: p.tex, nn: p.near, day, lit, shown, shake, pic: P.pic, gust: [gx, gy] }); G.full(null);
      let i = 0; const gust = 17 + 13 * Math.sin(t * .23) + 10 * Math.sin(t * .61 + 2);
      for (const f of F) { const X = f.x * B.W, Y = f.y * B.H, dx = X - B.px, dy = Y - B.py, q = Math.hypot(dx, dy); if (q < 150) { const k = (1 - q / 150) * dt; f.vx += (B.vx * 34 + dx * 3) * k; f.vy += (B.vy * 34 + dy * 3) * k; }
        f.age += dt; f.vx += (-gust * f.z + Math.sin(t * .9 + f.n) * 24 * f.z - f.vx) * dt * 1.2; f.vy += ((20 + 12 * Math.sin(t * 1.5 + f.n * 3)) * f.z + 6 - f.vy) * dt * 1.4; f.x += f.vx * dt / B.W; f.y += f.vy * dt / B.H; f.a += dt * (f.sp * 1.1 + f.vx * .006); f.c += dt * (.8 + Math.abs(f.sp) * 2.2 + Math.hypot(f.vx, f.vy) * .006); if (f.y > 1.09 || f.x < -.09 || f.x > 1.3) drop(f);
        D.set([X, Y, f.r, f.a, f.c, Math.min(1, f.age * 1.2) * f.o * shown, f.bl, 0], i++ * 8); }
      B.sprites(pet, spr, D, i, SOFT_BLEND, { hue: B.hue, day }); } };
  };
  WORLDS.blossom = { label: 'Blossom', h: 2, make: bloom('night') };
  WORLDS.whiteblossom = { label: 'White blossom', h: 12, make: bloom('day') };
  WORLDS.names.push('snow', 'aurora', 'ocean', 'fireflies', 'galaxy', 'blossom', 'whiteblossom');
})();
