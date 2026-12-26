# Pepper mode: an old cherry tree in white blossom over a moonlit lake, with pepper lanterns in its branches. Everything here is modelled from numbers.
import bpy, sys, math, time, numpy as np, random
from mathutils import Vector, Matrix, Quaternion
T0=time.time(); say=lambda *a: print('..','%.0fs'%(time.time()-T0),*a,flush=True)
A=dict(a.split('=',1) for a in sys.argv[sys.argv.index('--')+1:]); g=lambda k,d:type(d)(A.get(k,d))
S=bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
random.seed(g('seed',11)); RS=np.random.RandomState(g('seed',11)); U=random.uniform
def col(n): c=bpy.data.collections.new(n); S.collection.children.link(c); return c
C_={k:col(k) for k in ('land','tree','bloom','lamps','proto','swing')}
def mat(n,c,rough=.6,**k):
    m=bpy.data.materials.new(n); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=rough
    for q,v in k.items(): b.inputs[q.replace('_',' ')].default_value=v
    return m
def link(m): t=m.node_tree; return t,t.nodes,t.links,t.nodes['Principled BSDF']
def mesh(n,v,f,m,c,smooth=True):
    me=bpy.data.meshes.new(n); me.from_pydata([tuple(x) for x in v],[],f); me.materials.append(m); 
    if smooth: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    o=bpy.data.objects.new(n,me); C_[c].objects.link(o); return o

# ---- bark
bark=mat('bark',(.045,.030,.032),.85); t,n,l,b=link(bark); no=n.new('ShaderNodeTexNoise'); tc=n.new('ShaderNodeTexCoord'); mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(7,7,1.6); l.new(tc.outputs['Object'],mp.inputs[0]); l.new(mp.outputs[0],no.inputs[0]); no.inputs['Detail'].default_value=9; bu=n.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=.9; bu.inputs['Distance'].default_value=.06; l.new(no.outputs[0],bu.inputs['Height']); l.new(bu.outputs[0],b.inputs['Normal']); cr=n.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color=(.018,.012,.014,1); cr.color_ramp.elements[0].position=.35; cr.color_ramp.elements[1].color=(.12,.085,.085,1); cr.color_ramp.elements[1].position=.7; l.new(no.outputs[0],cr.inputs[0]); l.new(cr.outputs[0],b.inputs['Base Color'])

# ---- the tree: limbs that split, arch out and droop a little at the ends
cu=bpy.data.curves.new('limbs','CURVE'); cu.dimensions='3D'; cu.bevel_depth=1; cu.bevel_resolution=4; cu.use_fill_caps=True
TW=[]; HANG=[]
BASE=Vector((g('tx',5.2),g('ty',.6),.35))
def limb(p,d,r,L,k,path=0):
    nseg=max(4,int(L/.28)); pts=[(p.copy(),r)]; step=L/nseg; q=p.copy(); d=d.normalized(); kids=[]; r1=r*(.62 if k<2 else .45)
    for i in range(1,nseg+1):
        f=i/nseg; wob=Vector((U(-1,1),U(-1,1),U(-.8,.8)))*(.16 if k else .10); flat=Vector((d.x,d.y,0)); bend=Vector((0,0,(.10 if k<2 else .02)-(.13*f if k>=2 else 0)-max(0,d.z-.75)*.25))
        d=(d+wob+bend).normalized(); q=q+d*step; pts.append((q.copy(),r+(r1-r)*f)); 
        if k>=3 or (k==2 and f>.35): TW.append((q.copy(),d.copy(),k))
        if k<5 and i>nseg*(.30 if k else .72) and i<nseg and random.random()<(.55 if k<2 else .62): kids.append((q.copy(),d.copy(),pts[-1][1]))
        if k in (2,3) and q.z>3.2 and q.y<BASE.y+1.2: HANG.append((q.copy(),pts[-1][1]))
    sp=cu.splines.new('POLY'); sp.points.add(len(pts)-1)
    for a,(v,w) in zip(sp.points,pts): a.co=(*v,1); a.radius=max(w,.006)
    sp.use_smooth=True
    if k>=5: return
    for (v,dd,w) in kids:
        ax=Vector((U(-1,1),U(-1,1),U(-.35,.55))).normalized(); s=(dd*.75+ax*.85); s.z=max(s.z,-.15 if k>1 else .12); limb(v,s,w*U(.5,.72),L*U(.50,.74),k+1)
    for j in range(2 if k else 0): s=(d+Vector((U(-1,1),U(-1,1),U(-.4,.5)))*.75); limb(q,s,r1*U(.62,.85),L*U(.55,.76),k+1)
lean=Vector((-.42,-.10,1)); limb(BASE,lean,.50,2.3,0)
top=Vector([x for x in cu.splines[0].points[-1].co[:3]])
for a in (g('a0',172),205,150,95,40,-20,-70,262): 
    a=math.radians(a+U(-9,9)); z=U(.42,.75); limb(top+Vector((0,0,U(-.35,.05))),Vector((math.cos(a),math.sin(a)*.8,z)),U(.20,.30),U(2.9,3.7)*(1.18 if math.cos(a)<-.5 else 1),1)
for a in range(0,360,45): a=math.radians(a+U(-14,14)); v=BASE+Vector((0,0,.28)); sp=cu.splines.new('POLY'); pts=[v+Vector((math.cos(a)*x,math.sin(a)*x,-.32*x**.7-.02)) for x in (0,.35,.8,1.35,2)]; sp.points.add(4); [setattr(q,'co',(*p,1)) or setattr(q,'radius',w) for q,p,w in zip(sp.points,pts,(.32,.22,.13,.07,.02))]
o=bpy.data.objects.new('limbs',cu); cu.materials.append(bark); C_['tree'].objects.link(o); say('limbs',len(cu.splines),'twigs',len(TW),'hang',len(HANG))

# ---- blossom: five notched petals, warm heart; clusters of them stand on the twigs
pet=mat('petal',(.93,.86,.90),.55,Subsurface_Weight=.0); t,n,l,b=link(pet); tr=n.new('ShaderNodeBsdfTranslucent'); tr.inputs[0].default_value=(1,.80,.90,1); mx=n.new('ShaderNodeMixShader'); mx.inputs[0].default_value=.42; out=n['Material Output']; oi=n.new('ShaderNodeObjectInfo'); cr=n.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color=(.95,.93,.94,1); cr.color_ramp.elements[1].color=(.95,.70,.82,1); cr.color_ramp.elements[1].position=1; l.new(oi.outputs['Random'],cr.inputs[0]); l.new(cr.outputs[0],b.inputs['Base Color']); l.new(b.outputs[0],mx.inputs[1]); l.new(tr.outputs[0],mx.inputs[2]); l.new(mx.outputs[0],out.inputs[0])
heart=mat('heart',(.62,.09,.26),.6)
def flower(v,f,mi,at,R,s):
    for k in range(5):
        a=k*math.tau/5; b0=len(v)
        for x,y,z in ((0,0,0),(-.32,.42,.13),(.32,.42,.13),(-.36,.82,.27),(.36,.82,.27),(-.15,1.04,.30),(.15,1.04,.30),(0,.93,.27),(0,.45,.07)): 
            p=Vector((x*math.cos(a)-y*math.sin(a),x*math.sin(a)+y*math.cos(a),z))*s; v.append(at+R@p)
        for q in ((0,8,1),(0,2,8),(1,8,7,3),(8,2,4,7),(3,7,5),(7,4,6)): f.append(tuple(b0+i for i in q)); mi.append(0)
    b0=len(v); 
    for k in range(5): a=k*math.tau/5+.6; v.append(at+R@(Vector((math.cos(a)*.13,math.sin(a)*.13,.10))*s))
    f.append(tuple(range(b0,b0+5))); mi.append(1)
protos=[]
for j in range(4):
    v,f,mi=[],[],[]
    for i in range(11):
        q=Vector((RS.randn(),RS.randn(),RS.randn()*.9+.25)).normalized(); R=q.to_track_quat('Z','Y').to_matrix(); flower(v,f,mi,q*U(.7,1.15),R,U(.52,.72))
    o=mesh('cl%d'%j,v,f,pet,'proto',False); o.data.materials.append(heart); o.data.polygons.foreach_set('material_index',mi); protos.append(o)
per=g('per',1.0)
for j,pr in enumerate(protos):
    v,f=[],[]
    for (p,d,k) in TW:
        for _ in range(int(per*(1.6 if k==2 else 2.6)+random.random())):
            if random.randrange(4)!=j: continue
            c=p+Vector((RS.randn(),RS.randn(),RS.randn()))*(.10 if k==2 else .17); s=U(.055,.095)*g('cs',1.); q=Quaternion((U(-1,1),U(-1,1),U(-1,1),U(-1,1))).normalized(); b0=len(v)
            for a in (0,2.094,4.189): v.append(c+q@(Vector((math.cos(a),math.sin(a),0))*s*1.52))
            f.append((b0,b0+1,b0+2))
    e=mesh('em%d'%j,v,f,pet,'bloom',False); e.instance_type='FACES'; e.use_instance_faces_scale=True; e.instance_faces_scale=1/1.14; e.show_instancer_for_render=False; pr.parent=e; say('clusters',j,len(f))

# ---- the bank, grass and fallen petals
def hill(x,y): d=math.hypot((x-6.6)/6.4,(y-1.1)/3.7); h=.62*max(0,1-d*d*.55)-.16; return h+.05*math.sin(x*1.7+y)*math.cos(y*1.3)
nx,ny=170,110; xs=np.linspace(-1.5,17,nx); ys=np.linspace(-4.4,7,ny); earth=mat('earth',(.035,.050,.035),.95)
mesh('bank',[(x,y,hill(x,y)) for y in ys for x in xs],[(j*nx+i,j*nx+i+1,(j+1)*nx+i+1,(j+1)*nx+i) for j in range(ny-1) for i in range(nx-1)],earth,'land')
gr=mat('grass',(.050,.105,.062),.6); v,f=[],[]
for _ in range(g('grass',42000)):
    x,y=U(-1,16),U(-3.6,5); z=hill(x,y)
    if z<.015: continue
    h=U(.07,.24)*(1.5 if z<.09 else 1); a=U(0,6.28); w=.007; dx,dy=math.cos(a)*w,math.sin(a)*w; bx,by=U(-.08,.08),U(-.08,.08); b0=len(v); v+=[(x-dx,y-dy,z-.02),(x+dx,y+dy,z-.02),(x+bx*.5+dx*.6,y+by*.5+dy*.6,z+h*.6),(x+bx*.5-dx*.6,y+by*.5-dy*.6,z+h*.6),(x+bx*1.4,y+by*1.4,z+h)]; f+=[(b0,b0+1,b0+2,b0+3),(b0+3,b0+2,b0+4)]
mesh('grass',v,f,gr,'land',False)
fall=mat('fallen',(.86,.76,.82),.6); v,f=[],[]
def lay(x,y,z,s,tilt=.35):
    q=Quaternion((1,U(-tilt,tilt),U(-tilt,tilt),U(-3,3))).normalized(); b0=len(v)
    for a,b in ((0,-1),(-.55,-.2),(-.6,.5),(-.2,.95),(0,.78),(.2,.95),(.6,.5),(.55,-.2)): v.append(Vector((x,y,z))+q@Vector((a*s,b*s,.12*s*abs(a))))
    f.append(tuple(range(b0,b0+8)))
for _ in range(9000):
    r=abs(RS.randn())*3.1; a=U(0,6.28); x,y=BASE.x-.6+math.cos(a)*r*1.35,BASE.y+math.sin(a)*r*.8; z=hill(x,y)
    if z>.03: lay(x,y,z+U(.02,.12),U(.018,.032))
for _ in range(2600): # on the water
    x,y=U(-9,3.2)+RS.randn()*.6,U(-7,8); 
    if hill(x,y)<-.02 and random.random()<math.exp(-abs(x-1.4)/3.4)*1.1: lay(x,y,.006,U(.018,.032),.03)
mesh('fallen',v,f,fall,'land',False)
st=mat('stone',(.030,.030,.038),.8); 
def rock(x,y,s):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3,radius=s,location=(x,y,max(hill(x,y),-.02)+s*.12)); o=bpy.context.object; ph=[U(0,6) for _ in range(6)]
    for q in o.data.vertices: c=q.co; k=1+.24*math.sin(c.x/s*2.3+ph[0])*math.cos(c.y/s*2.1+ph[1])+.15*math.sin(c.z/s*4+c.x/s*3+ph[2])+.07*math.sin(c.x/s*8+ph[3])*math.sin(c.y/s*7+c.z/s*6+ph[4]); q.co=Vector((c.x*k*1.2,c.y*k,c.z*k*.72))
    o.data.materials.append(st); o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons)); S.collection.objects.unlink(o) if o.name in S.collection.objects else bpy.context.collection.objects.unlink(o); C_['land'].objects.link(o)
for x,y,s in ((-.1,-.9,.26),(.45,-1.5,.20),(1.2,-2.2,.38),(1.95,-2.6,.22),(3.1,-3.0,.30),(-.35,.2,.18),(4.6,-3.15,.42),(6.4,-3.2,.26)): rock(x,y,s)

# ---- water, hills, moon, sky
wa=mat('water',(.006,.007,.016),.035); t,n,l,b=link(wa); b.inputs['IOR'].default_value=1.6; tc=n.new('ShaderNodeTexCoord'); mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(.8,3.2,1); no=n.new('ShaderNodeTexNoise'); no.inputs['Detail'].default_value=3; no.inputs['Scale'].default_value=1.3; l.new(tc.outputs['Object'],mp.inputs[0]); l.new(mp.outputs[0],no.inputs[0]); bu=n.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=.05; bu.inputs['Distance'].default_value=.03; l.new(no.outputs[0],bu.inputs['Height']); l.new(bu.outputs[0],b.inputs['Normal'])
mesh('water',[(-400,-30,0),(400,-30,0),(400,900,0),(-400,900,0)],[(0,1,2,3)],wa,'land')
def ridge(y,h,c,sd,w=520,base=0):
    m=bpy.data.materials.new('ridge'); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); e=nt.nodes.new('ShaderNodeEmission'); ou=nt.nodes.new('ShaderNodeOutputMaterial'); gx=nt.nodes.new('ShaderNodeNewGeometry'); sx=nt.nodes.new('ShaderNodeSeparateXYZ'); mr=nt.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value=0; mr.inputs[2].default_value=h*.75; mi=nt.nodes.new('ShaderNodeMix'); mi.data_type='RGBA'; mi.inputs[6].default_value=(*[min(1,q*2.1+.012) for q in c],1); mi.inputs[7].default_value=(*c,1); L=nt.links; L.new(gx.outputs[0],sx.inputs[0]); L.new(sx.outputs[2],mr.inputs[0]); L.new(mr.outputs[0],mi.inputs[0]); L.new(mi.outputs[2],e.inputs[0]); L.new(e.outputs[0],ou.inputs[0])
    r=np.random.RandomState(sd); x=np.linspace(-w,w,900); z=np.zeros(900)
    for o in range(1,8): z+=np.sin(x/w*math.pi*o*1.7+r.rand()*6.28)/o**1.15*r.uniform(.5,1)
    z=(z-z.min())/(z.max()-z.min()); z=h*(.25+.75*z)+r.randn(900)*h*.006*(1 if y<200 else .4); v=[(a,y,-1) for a in x]+[(a,y,q) for a,q in zip(x,z)]; mesh('ridge',v,[(i,i+1,901+i,900+i) for i in range(899)],m,'land',False)
ridge(620,120,(.040,.026,.072),3); ridge(430,66,(.026,.018,.052),8); ridge(260,26,(.015,.012,.034),21); ridge(170,9,(.008,.008,.020),5)
M=Vector((g('mx',-341.),600,g('mz',212.))); bpy.ops.mesh.primitive_uv_sphere_add(segments=96,ring_count=48,radius=g('mr',27.),location=M); mo=bpy.context.object; mm=bpy.data.materials.new('moon'); mm.use_nodes=True; nt=mm.node_tree; nt.nodes.clear(); e=nt.nodes.new('ShaderNodeEmission'); ou=nt.nodes.new('ShaderNodeOutputMaterial'); tn=nt.nodes.new('ShaderNodeTexNoise'); tn.inputs['Scale'].default_value=.045; tn.inputs['Detail'].default_value=7; tc=nt.nodes.new('ShaderNodeTexCoord'); cr=nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position=.40; cr.color_ramp.elements[0].color=(.50,.42,.56,1); cr.color_ramp.elements[1].position=.60; cr.color_ramp.elements[1].color=(1,.94,.95,1); nt.links.new(tc.outputs['Object'],tn.inputs[0]); nt.links.new(tn.outputs[0],cr.inputs[0]); nt.links.new(cr.outputs[0],e.inputs[0]); e.inputs[1].default_value=g('mb',1.05); nt.links.new(e.outputs[0],ou.inputs[0]); mo.data.materials.append(mm); mo.data.polygons.foreach_set('use_smooth',[True]*len(mo.data.polygons))
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; nt=w.node_tree; bg=nt.nodes['Background']; tc=nt.nodes.new('ShaderNodeTexCoord'); sx=nt.nodes.new('ShaderNodeSeparateXYZ'); cr=nt.nodes.new('ShaderNodeValToRGB'); E=cr.color_ramp.elements; E[0].position=0; E[0].color=(.155,.058,.128,1); E[1].position=1; E[1].color=(.006,.006,.022,1)
for p,c in ((.10,(.085,.036,.105,1)),(.26,(.032,.020,.070,1)),(.5,(.012,.010,.038,1))): k=E.new(p); k.color=c
nt.links.new(tc.outputs['Generated'],sx.inputs[0]); nt.links.new(sx.outputs[2],cr.inputs[0]); nt.links.new(cr.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=g('sky',1.15); w.lightgroup='' if hasattr(w,'lightgroup') else None

# ---- pepper lanterns
def glow(n,c1,c2,s):
    m=bpy.data.materials.new(n); m.use_nodes=True; t,no,l,b=link(m); b.inputs['Base Color'].default_value=(.85,.10,.32,1); b.inputs['Roughness'].default_value=.28; b.inputs['Coat Weight'].default_value=.6; lw=no.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value=.42; mi=no.new('ShaderNodeMix'); mi.data_type='RGBA'; mi.inputs[6].default_value=(*c1,1); mi.inputs[7].default_value=(*c2,1); l.new(lw.outputs['Facing'],mi.inputs[0]); l.new(mi.outputs[2],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=s; return m
hot=glow('hot',(1,.17,.36),(.62,.012,.13),g('hot',.62)); cap=mat('cap',(.09,.30,.10),.45,Emission_Color=(.10,.34,.12,1),Emission_Strength=.22); rope=mat('rope',(.10,.07,.06),.9)
def tube(path,rad,m,c,ns=20):
    v,f=[],[]; up=Vector((0,1,0))
    for i,(p,r) in enumerate(zip(path,rad)):
        d=(path[min(i+1,len(path)-1)]-path[max(i-1,0)]).normalized(); a=d.cross(up).normalized(); b=a.cross(d)
        for k in range(ns): q=k*math.tau/ns; v.append(p+a*math.cos(q)*r+b*math.sin(q)*r)
        if i: 
            for k in range(ns): f.append(((i-1)*ns+k,(i-1)*ns+(k+1)%ns,i*ns+(k+1)%ns,i*ns+k))
    f.append(tuple(range(ns))[::-1]); f.append(tuple(range(len(v)-ns,len(v)))); return mesh('tube',v,f,m,c)
INFO=[]
def lantern(p,r,drop,s,turn):
    L=p-Vector((0,0,drop+r)); tube([p,L],[.006,.006],rope,'lamps',6); X=lambda x,z:L+Vector((math.cos(turn)*x*s,math.sin(turn)*x*s,z*s)); n=30; pa,ra=[],[]
    for i in range(n+1): f=i/n; pa.append(X(.30*f**2.6-.075*math.sin(f*2.9),-.06-1.02*f)); ra.append(s*max(.003,.268*min(1,(f/.10+.12))**.42*(1-f**1.9)**.80*(1+.05*math.sin(f*9))))
    tube(pa,ra,hot,'lamps',36)
    v,f=[],[]; K=60 # the green cap, with five points that lie over its shoulders
    for q in range(7):
        for k in range(K): a=k*math.tau/K; pt=.5+.5*math.cos(5*a); dn=q/6; r=(.03+.245*math.sin(min(1,dn*1.1)*math.pi/2)); z=.025-.20*dn**1.8*(.45+.95*pt); v.append(X(0,0)+Vector((math.cos(a)*r*s,math.sin(a)*r*s,z*s)))
        if q: f+=[((q-1)*K+k,(q-1)*K+(k+1)%K,q*K+(k+1)%K,q*K+k) for k in range(K)]
    mesh('cap',v,f,cap,'lamps'); tube([X(.05,.21),X(.03,.15),X(.0,.07),X(0,.0)],[s*.026,s*.030,s*.034,s*.055],cap,'lamps',12)
    li=bpy.data.lights.new('lamp','POINT'); li.energy=g('lp',70.)*s*s*4; li.color=(1,.30,.46); li.shadow_soft_size=.18*s; lo=bpy.data.objects.new('lamp',li); lo.location=X(.02,-.45); lo.lightgroup='lamps' if hasattr(lo,'lightgroup') else ''; C_['lamps'].objects.link(lo); lo.visible_camera=False; INFO.append((p.copy(),X(.33,-1.12)))
say('ready to hang')
exec(open(__file__.replace('scene.py','look.py')).read())
