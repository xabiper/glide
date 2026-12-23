# small modelling kit: meshes from numbers, materials from nodes
import bpy, math, random, numpy as np
from mathutils import Vector as V3
W=.9; H=.9/1.508; C=7.5; HOR=.735
X=lambda u,y:(u-.5)*W*y
Z=lambda v,y:C+(HOR-v)*H*y
rnd=random.Random(7)
def gn(x,y,s=0):
    x=np.asarray(x,float); y=np.asarray(y,float); xi=np.floor(x).astype(np.int64); yi=np.floor(y).astype(np.int64); fx=x-xi; fy=y-yi
    def g(ix,iy):
        n=(ix*374761393+iy*668265263+s*974634777)&0x7fffffff; n=((n^(n>>13))*1274126177)&0x7fffffff; a=(n^(n>>16))%6283/1000.; return np.cos(a),np.sin(a)
    u=fx*fx*fx*(fx*(fx*6-15)+10); v=fy*fy*fy*(fy*(fy*6-15)+10); r=0
    for dx in(0,1):
        for dy in(0,1):
            a,b=g(xi+dx,yi+dy); r=r+(a*(fx-dx)+b*(fy-dy))*(u if dx else 1-u)*(v if dy else 1-v)
    return r*1.5
def fbm(x,y,o=5,s=0,g=.5):
    r=0;a=1;t=0
    for i in range(o): r=r+a*gn(x,y,s+i*17); t+=a; a*=g; x=x*2.03+11.3; y=y*2.03+4.7
    return r/t
def ridged(x,y,o=5,s=0):
    r=0;a=1;t=0
    for i in range(o): r=r+a*(1-np.abs(gn(x,y,s+i*13))*2); t+=a; a*=.5; x=x*2.07+3.1; y=y*2.07+8.2
    return r/t
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))

class Mesh:
    all={}
    def __init__(s,name,smooth=False,group=None): s.n=name; s.v=[]; s.f=[]; s.sm=smooth; s.g=group; Mesh.all[name]=s
    def poly(s,pts):
        i=len(s.v); s.v+=[tuple(p) for p in pts]; s.f.append(tuple(range(i,i+len(pts))))
    def grid(s,P,flip=False): # P: rows of points
        n=len(P); m=len(P[0]); i=len(s.v); s.v+=[tuple(p) for r in P for p in r]
        for a in range(n-1):
            for b in range(m-1):
                q=(i+a*m+b,i+a*m+b+1,i+(a+1)*m+b+1,i+(a+1)*m+b); s.f.append(q[::-1] if flip else q)
    def hexa(s,p): # 8 corners: bottom ccw 0-3, top 4-7
        i=len(s.v); s.v+=[tuple(a) for a in p]
        for q in((3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)): s.f.append(tuple(i+k for k in q))
def M(name,**k): return Mesh.all.get(name) or Mesh(name,**k)
class Fr:
    def __init__(s,o,yaw): s.o=o; a=math.radians(yaw); s.c=math.cos(a); s.s=math.sin(a); s.yaw=yaw
    def p(s,x,y,z): return (s.o[0]+x*s.c-y*s.s, s.o[1]+x*s.s+y*s.c, s.o[2]+z)
    def sub(s,x,y,z,yaw): return Fr(s.p(x,y,z),s.yaw+yaw)
    def box(s,m,x0,x1,y0,y1,z0,z1): M(m).hexa([s.p(x0,y0,z0),s.p(x1,y0,z0),s.p(x1,y1,z0),s.p(x0,y1,z0),s.p(x0,y0,z1),s.p(x1,y0,z1),s.p(x1,y1,z1),s.p(x0,y1,z1)])
    def cyl(s,m,x,y,z0,z1,r0,r1=None,n=10,smooth=True):
        r1=r0 if r1 is None else r1; me=M(m,smooth=smooth) if m not in Mesh.all else M(m)
        A=[[s.p(x+math.cos(t)*r,y+math.sin(t)*r,z) for t in[k/n*2*math.pi for k in range(n+1)]] for r,z in((r0,z0),(r1,z1))]
        me.grid(A); me.poly(A[1][:-1])
def lerp(a,b,t): return tuple(a[i]+(b[i]-a[i])*t for i in range(3))
def snow(p00,p10,p11,p01,T=.55,edge=(1,1,0,1),cell=.35,mat='snow',lump=.35,seed=None,round_=.9):
    """a thick rounded blanket over a sloping quad. edge: which sides end (00-10, 10-11, 11-01, 01-00) get rounded off"""
    L=lambda a,b:math.dist(a,b); n=max(4,min(90,int(max(L(p00,p10),L(p01,p11))/cell))); m=max(4,min(60,int(max(L(p00,p01),L(p10,p11))/cell))); sd=seed or rnd.randint(1,9999)
    a=np.linspace(0,1,n+1); b=np.linspace(0,1,m+1); A,B=np.meshgrid(a,b,indexing='ij'); q=[np.array(p) for p in(p00,p10,p11,p01)]
    P=(1-A)[...,None]*(1-B)[...,None]*q[0]+A[...,None]*(1-B)[...,None]*q[1]+A[...,None]*B[...,None]*q[2]+(1-A)[...,None]*B[...,None]*q[3]
    lu=max(L(p00,p10),.01); lv=max(L(p00,p01),.01); r=T*round_
    def fall(d): d=np.clip(d/r,0,1); return np.sqrt(np.clip(1-(1-d)**2,0,1))
    h=np.ones_like(A)
    if edge[0]: h=h*fall(B*lv+.02)
    if edge[1]: h=h*fall((1-A)*lu+.02)
    if edge[2]: h=h*fall((1-B)*lv+.02)
    if edge[3]: h=h*fall(A*lu+.02)
    nz=1+lump*1.25*fbm(P[...,0]*.35+sd,P[...,1]*.35+P[...,2]*.3,3,sd)+lump*.5*fbm(P[...,0]*1.6,P[...,1]*1.6+P[...,2],2,sd+5)
    top=P.copy(); top[...,2]+=T*h*nz
    # edges bulge over a little and sag
    if edge[0]: k=(1-ss(0,.12,B))*.5; d=(q[0]-q[3]); d=d/np.linalg.norm(d); top+= (k*T*.55*(1+.5*fbm(A*lu*.8,A*0+sd,2,sd)))[...,None]*d
    me=M(mat,smooth=True); me.grid(top.tolist())
    # skirt down to the roof
    def skirt(line,base): me.grid([line,base])
    dn=lambda pts:[(p[0],p[1],p[2]-.05) for p in pts]
    skirt(dn(P[:,0].tolist()),top[:,0].tolist()); skirt(top[:,-1].tolist(),dn(P[:,-1].tolist())); skirt(top[0,:].tolist(),dn(P[0,:].tolist())); skirt(dn(P[-1,:].tolist()),top[-1,:].tolist())
def flat(f,x0,x1,y0,y1,z,T=.45,**k): snow(f.p(x0,y0,z),f.p(x1,y0,z),f.p(x1,y1,z),f.p(x0,y1,z),T,edge=(1,1,1,1),**k)
WINS=[]
def window(f,x,z,w,h,g,frame='frame',shut=None,bars=(1,1),lit=1.,deep=.12,y=0,sill=True,arch=False):
    """in the wall at local y: glass set back, frame, bars, open shutters"""
    pane='pane%d'%g if rnd.random()<lit else 'dark'; M(pane)
    M(pane).poly([f.p(x-w/2,y-.004,z),f.p(x+w/2,y-.004,z),f.p(x+w/2,y-.004,z+h),f.p(x-w/2,y-.004,z+h)])
    t=.07
    for a,b,c,d in((-w/2-t,-w/2,-t,h+t),(w/2,w/2+t,-t,h+t),(-w/2,w/2,-t,0),(-w/2,w/2,h,h+t)): f.box(frame,x+a,x+b,y-.07,y,z+c,z+d)
    for i in range(bars[0]): c=x-w/2+w*(i+1)/(bars[0]+1); f.box(frame,c-.025,c+.025,y-.04,y-.005,z,z+h)
    for i in range(bars[1]): c=z+h*(i+1)/(bars[1]+1); f.box(frame,x-w/2,x+w/2,y-.04,y-.005,c-.02,c+.02)
    if sill: f.box(frame,x-w/2-.12,x+w/2+.12,y-.16,y,z-.12,z-.06); snow(f.p(x-w/2-.1,y-.16,z-.06),f.p(x+w/2+.1,y-.16,z-.06),f.p(x+w/2+.1,y,z-.06),f.p(x-w/2-.1,y,z-.06),.07,edge=(1,1,0,1),cell=.12)
    if shut:
        for sg in(-1,1):
            q=f.sub(x+sg*(w/2+.06),y-.02,z,(-62 if sg>0 else 62)); s0,s1=(0,w*.5) if sg>0 else(-w*.5,0); q.box(shut,s0,s1,-.05,0,-.02,h+.02)
    if pane!='dark': WINS.append((*f.p(x,y,z+h/2),w,h,g))
def rail(f,x0,x1,y0,y1,z,h=1.,mat='darkwood',sn=True,gap=.16):
    """a wooden balcony with a floor, posts, slats and snow on the rail; open to the wall"""
    f.box(mat,x0,x1,y0,y1,z-.15,z)
    def side(a,b):
        L=math.dist(a,b); n=max(2,int(L/gap)); an=math.degrees(math.atan2(b[1]-a[1],b[0]-a[0])); q=f.sub(a[0],a[1],z,an)
        q.box(mat,0,L,-.05,.05,h-.08,h); q.box(mat,0,L,-.03,.03,.08,.16)
        for i in range(n+1): q.box(mat,i*L/n-.045,i*L/n+.045,-.02,.02,.1,h-.05)
        if sn: snow(q.p(0,-.09,h),q.p(L,-.09,h),q.p(L,.09,h),q.p(0,.09,h),.2,edge=(1,1,1,1),cell=.18)
    side((x0,y0),(x1,y0)); side((x0,y1),(x0,y0)); side((x1,y0),(x1,y1))
def house(f,w,d,hw,rh,wall,roof='darkwood',ov=.8,ovf=1.0,T=.55,ridge=.5,sn=True,trim=None,base=3,gablewood=None,zl=None,zr=None):
    """gable to the front (y=0), ridge runs back. hw: wall height, rh: height of the gable"""
    a=w*ridge; zl=hw if zl is None else zl; zr=hw if zr is None else zr; top=hw+rh; m=M(wall); p=f.p
    m.poly([p(0,0,-base),p(w,0,-base),p(w,0,zr),p(a,0,top),p(0,0,zl)]); m.poly([p(w,d,-base),p(0,d,-base),p(0,d,zl),p(a,d,top),p(w,d,zr)]); m.poly([p(0,d,-base),p(0,0,-base),p(0,0,zl),p(0,d,zl)]); m.poly([p(w,0,-base),p(w,d,-base),p(w,d,zr),p(w,0,zr)])
    if gablewood: M(gablewood).poly([p(0,-.05,zl),p(w,-.05,zr),p(a,-.05,top)])
    for sg,xe,ze in((-1,0,zl),(1,w,zr)):
        sl=(top-ze)/abs(a-xe); xo=xe+sg*ov; zo=ze-ov*sl; th=.22; E0=p(xo,-ovf,zo); E1=p(xo,d+ovf*.6,zo); R0=p(a,-ovf,top); R1=p(a,d+ovf*.6,top); up=lambda q,k:(q[0],q[1],q[2]+k)
        A=[E0,E1,R1,R0] if sg<0 else [E1,E0,R0,R1]; A=A if sg<0 else A
        M(roof).hexa([*(A if sg>0 else A[::-1]),*[up(q,th) for q in(A if sg>0 else A[::-1])]])
        if trim: # barge board along the front edge
            M(trim).hexa([p(xo,-ovf-.06,zo-.12),p(a,-ovf-.06,top-.12),p(a,-ovf,top-.12),p(xo,-ovf,zo-.12),p(xo,-ovf-.06,zo+th+.05),p(a,-ovf-.06,top+th+.05),p(a,-ovf,top+th+.05),p(xo,-ovf,zo+th+.05)])
        if sn:
            if sg<0: snow(up(E1,th),up(E0,th),up(R0,th),up(R1,th),T)
            else: snow(up(E0,th),up(E1,th),up(R1,th),up(R0,th),T)
        if sn and d>4:
            L=math.dist(E0,E1); t=rnd.random()*.3
            while t<L:
                l=rnd.choice((.12,.2,.3,.45,.7))*rnd.uniform(.6,1.2); q=lerp(E0,E1,t/L); tube('ice',q,(q[0],q[1],q[2]-l),.035+l*.03,.004,4); t+=rnd.choice((.12,.18,.25,.9,1.6))
def chimney(f,x,y,z,h=1.6,r=.4,mat='brick'):
    f.box(mat,x-r,x+r,y-r,y+r,z-2,z+h); f.box('stonelight',x-r-.1,x+r+.1,y-r-.1,y+r+.1,z+h,z+h+.12)
    for a in(-r,r-.12): f.box('darkwood',x+a,x+a+.12,y-r,y+r,z+h+.12,z+h+.45)
    f.box('stonelight',x-r-.12,x+r+.12,y-r-.12,y+r+.12,z+h+.45,z+h+.55); flat(f,x-r-.12,x+r+.12,y-r-.12,y+r+.12,z+h+.55,.4,cell=.12)
def tube(m,a,b,r0,r1,n=5):
    a=V3(a); b=V3(b); d=(b-a).normalized(); s=d.cross(V3((0,0,1)) if abs(d.z)<.95 else V3((1,0,0))).normalized(); t=s.cross(d)
    M(m,smooth=True).grid([[tuple(c+(s*math.cos(k/n*6.2832)+t*math.sin(k/n*6.2832))*r) for k in range(n+1)] for c,r in((a,r0),(b,r1))])
def bare(m,sm,h=9.,seed=1,lv=6,spread=.5,snowy=1.,r=None):
    """a leafless tree: every branch splits and thins, with a line of snow on whatever lies flat enough"""
    R=random.Random(seed)
    def go(p,d,L,r,k):
        n=3 if k>2 else 2; q=p
        for i in range(n):
            d=(d+V3((R.uniform(-1,1),R.uniform(-1,1),R.uniform(-.3,.7)))*.13).normalized(); e=q+d*(L/n); tube(m,q,e,r*(1-.12*i),r*(1-.12*(i+1)),6 if k>3 else 3)
            if snowy and abs(d.z)<.86 and r<.35 and R.random()<.9*snowy: u=V3((0,0,r*.75+.012)); tube(sm,q+u,e+u,max(r*.8,.014),max(r*.7,.012),4 if k>2 else 3)
            q=e
        if k==0: return
        for i in range(2 if R.random()<.55 else 3):
            a=R.uniform(0,6.283); s=R.uniform(.55,1.15)*spread; ax=d.cross(V3((math.cos(a),math.sin(a),.3))).normalized(); nd=(d*math.cos(s)+ax*math.sin(s)); nd.z+=.10; go(q,nd.normalized(),L*R.uniform(.62,.84),r*(.72 if i==0 else R.uniform(.45,.66)),k-1)
    go(V3((0,0,-.3)),V3((0,0,1)),h*.27,r or h*.026,lv)
def fir(m,sm,h=10.,seed=1,whorls=26,per=11,twigs=True,snowy=.8,rad=.24):
    """a spruce: drooping boughs in rings, each a fan of needles, with snow lying on top"""
    R=random.Random(seed); N=M(m); S=M(sm); tube('bark',(0,0,-.5),(0,0,h*.97),h*.016,.01,6)
    for w in range(whorls):
        t=(w+R.random()*.6)/whorls; z=h*(.06+.93*t); L0=h*rad*(1-t)**.82*(1+.12*math.sin(w*2.1))+.05*h*(1-t)*.5+.02*h; n=max(4,int(per*(1-t*.55)))
        for b in range(n):
            a=b/n*6.283+R.random()*.7+w*.8; L=L0*R.uniform(.72,1.12); dr=R.uniform(.28,.5)*(1-.5*t); ca,sa=math.cos(a),math.sin(a); pt=lambda s,o,lift=0:(ca*s*L-sa*o,sa*s*L+ca*o,z+L*(.10*s-dr*s*s*1.25)+lift)
            wd=L*.30
            if twigs:
                for k in range(1,8):
                    s=k/8+.03; o=wd*(1-abs(s-.45)*1.1)*R.uniform(.8,1.15)
                    for sg in(-1,1):
                        A=pt(s-.10,0); B_=pt(s+.05,0); T=pt(s+.17,sg*o,-L*.05); N.poly([A,B_,T] if sg>0 else [B_,A,T]); 
                        if R.random()<snowy*.75: lf=.012*h*.25+.02; N2=[pt(s-.07,sg*.03*L,lf),pt(s+.04,sg*.03*L,lf),pt(s+.12,sg*o*R.uniform(.5,.8),lf-L*.03)]; S.poly(N2 if sg>0 else [N2[1],N2[0],N2[2]])
                N.poly([pt(.86,-.03*L),pt(.86,.03*L),pt(1.06,0)])
                if R.random()<snowy: S.grid([[pt(s,o,.03+.004*h*(1-abs(o)/(wd*.3+.001))) for o in(-wd*.26*(1-s*.6),0,wd*.26*(1-s*.6))] for s in(.25,.5,.75,.95)],flip=True)
            else:
                N.poly([pt(0,0),pt(.55,-wd),pt(1,0),pt(.55,wd)])
                if R.random()<snowy: S.poly([pt(.15,0,.02*h*.3),pt(.55,-wd*.62,.02*h*.3),pt(.93,0,.02*h*.3),pt(.55,wd*.62,.02*h*.3)])
# ---- materials
def mat(name,col,rough=.8,build=None,bump=None):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; b.inputs['Specular IOR Level'].default_value=.25
    if build: build(nt,b)
    return m
def nn(nt,t,**k):
    n=nt.nodes.new('ShaderNode'+t)
    for a,v in k.items():
        if a[0]=='_': n.inputs[a[1:].replace('_',' ')].default_value=v
        else: setattr(n,a,v)
    return n
def ramp(nt,src,stops,mode='LINEAR'):
    r=nn(nt,'ValToRGB'); r.color_ramp.interpolation=mode; e=r.color_ramp.elements
    while len(e)<len(stops): e.new(.5)
    for x,(p,c) in zip(e,stops): x.position=p; x.color=(*c,1) if len(c)==3 else c
    nt.links.new(src,r.inputs[0]); return r
def bump(nt,b,src,s=.3,d=.05): n=nn(nt,'Bump',_Strength=s,_Distance=d); nt.links.new(src,n.inputs['Height']); nt.links.new(n.outputs[0],b.inputs['Normal']); return n
def finish(groups=()):
    for k,s in Mesh.all.items():
        if not s.v: continue
        yield k,make(k,s)
def make(k,s):
    me=bpy.data.meshes.new(k); me.from_pydata(s.v,[],s.f); me.validate(); n=len(me.loops); co=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',co); co=co.reshape(-1,3)
    li=np.empty(n,int); me.loops.foreach_get('vertex_index',li); pn=np.empty(len(me.polygons)*3); me.polygons.foreach_get('normal',pn); pn=pn.reshape(-1,3); lt=np.empty(len(me.polygons),int); me.polygons.foreach_get('loop_total',lt); N=np.repeat(pn,lt,0)
    t=np.stack([-N[:,1],N[:,0],0*N[:,0]],1); l=np.linalg.norm(t,axis=1); fl=l<.35; t=t/np.maximum(l,1e-6)[:,None]; P=co[li]; uv=np.stack([np.where(fl,P[:,0],(P*t).sum(1)),np.where(fl,P[:,1],P[:,2])],1); me.uv_layers.new(name='UV').data.foreach_set('uv',uv.ravel())
    if s.sm: me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),bool))
    o=bpy.data.objects.new(k,me); return o
