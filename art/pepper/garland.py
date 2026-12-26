# The flowers on Glide's window in Pepper mode: white roses, sakura, buds and leaves, tied into a corner, a spray, a vine or a hanging branch.
# (blender -b --factory-startup -P garland.py -- what=corner|spray|vine|branch|rose out=… w=… spp=… seed=…)   needs rose.py and sprig.py next to it
import os, sys, math, random, numpy as np
HERE=os.path.dirname(os.path.abspath(__file__)); W=lambda n: open([p for p in (os.path.join(HERE,n),os.path.join(HERE,'..','rose',n)) if os.path.exists(p)][0]).read()
r=W('rose.py'); r=r[:r.index("def area(")]; Q={'__name__':'rose'}; exec(compile(r,'rose.py','exec'),Q)
s=W('sprig.py'); s=s[:s.index("if g('what','branch')=='flower'")]; exec(compile(s,'sprig.py','exec'))
what=g('what','corner'); random.seed(g('seed',4)); HI=g('sub',1)
# ---- roses: three stages, each built once and then copied
stage={}
def rose_mesh(bl):
    if bl in stage: return stage[bl]
    ob=[Q['obj']('p%d'%i,Q['petal'](i,bl),Q['NU'],Q['W_'],.010,HI) for i in range(Q['N'])]; dg=bpy.context.evaluated_depsgraph_get(); V,F,n=[],[],0
    import bmesh; bm=bmesh.new()
    for o in ob: bm.from_mesh(o.evaluated_get(dg).to_mesh())
    me=bpy.data.meshes.new('rose%s'%bl); bm.to_mesh(me); bm.free(); me.materials.clear(); me.materials.append(Q['W_']); me.polygons.foreach_set('material_index',[0]*len(me.polygons)); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    for o in ob: bpy.data.objects.remove(o)
    co=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); rad=np.percentile(np.hypot(co[:,0],co[:,1]),98); mid=float(co[:,2].mean()); stage[bl]=(me,rad,mid); print('rose',bl,'radius %.2f mid %.2f verts %d'%(rad,mid,len(co))); return stage[bl]
def rose(x,y,rad,bl=1.,z=.35,lean=(0,0)): # lean: which way it looks
    me,R0,mid=rose_mesh(bl); k=rad/R0; o=bpy.data.objects.new('rose',me); S.collection.objects.link(o); d=Vector((lean[0]+U(-.10,.10),lean[1]+U(-.10,.10),1)).normalized(); R=(d.to_track_quat('Z','Y').to_matrix()@Matrix.Rotation(U(0,6.28),3,'Z')).to_4x4(); o.matrix_world=Matrix.Translation((x,y,z))@R@Matrix.Scale(k,4)@Matrix.Translation((0,0,-mid))
def leaf(x,y,a,L=1.,z=-.35,up=.12): # a rose leaf that starts at x,y and points to angle a
    nu,nv=13,23; u=np.linspace(-1,1,nu)[None,:]; v=np.linspace(0,1,nv)[:,None]; wd=.30*np.sin(np.pi*np.clip(v,0,1)**.80)**.85*(1-.22*v); yy=u*wd*(1+.06*np.sin(v*46)*np.abs(u)**4); sx=v+0*u; b=U(-.10,.10); yy=yy+b*v*v; zz=.36*np.abs(u)*wd+.02*np.sin(v*9+a)-.18*v**2.2
    P=np.stack([sx,yy,zz],-1)*L; o=Q['obj']('leaf',P,nu,Q['G_'],.008,1); o.matrix_world=Matrix.Translation((x,y,z))@Matrix.Rotation(a,4,'Z')@Matrix.Rotation(U(-.5,.5),4,'X')@Matrix.Rotation(-up+U(-.1,.1),4,'Y')
def twig(P,r0,r1,m=stem):
    c=bpy.data.curves.new('b','CURVE'); c.dimensions='3D'; c.bevel_depth=1; c.bevel_resolution=3; sp=c.splines.new('NURBS'); sp.points.add(len(P)-1); sp.use_endpoint_u=True; sp.order_u=min(4,len(P))
    for i,(a,p) in enumerate(zip(sp.points,P)): a.co=(*p,1); a.radius=r0+(r1-r0)*i/(len(P)-1)
    c.materials.append(m); o=bpy.data.objects.new('b',c); S.collection.objects.link(o)
LINE=[]
def tie(x,y,far=1.5): # a thin stem to the nearest branch
    if not LINE: return
    q=min(LINE,key=lambda q:(q[0]-x)**2+(q[1]-y)**2); e=Vector((x,y,-.12)); v=Vector((q[0],q[1],-.22)); d=(e-v).length
    if .12<d<far: twig([v,v+(e-v)*.5+Vector((-(e-v).y*.18,(e-v).x*.18,.03)),e],.022,.014)
def sak(x,y,s_,z=.12,lean=(0,0)): tie(x,y); flower(Vector((x,y,z)),Vector((lean[0]+U(-.3,.3),lean[1]+U(-.3,.3),1)).normalized(),s_,U(.08,.34))
def sbud(x,y,a,s_=.42,z=0): tie(x-math.cos(a)*s_*.3,y-math.sin(a)*s_*.3); d=Vector((math.cos(a),math.sin(a),.25)).normalized(); bud_(Vector((x,y,z)),d,s_)
def rbud(x,y,a,rad=.34,z=.1): [leaf(x-math.cos(a)*rad*.5,y-math.sin(a)*rad*.5,a+k,rad*1.7,z-.3) for k in (-.8,0,.8)]; rose(x,y,rad,.55,z,(math.cos(a)*.7,math.sin(a)*.7))
def trail(P,n,L,flowers=(),tip_=True): # a stem with leaves left and right, thinner towards its end
    P=[Vector((*p,-.22+.05*math.sin(i*2.1))) for i,p in enumerate(P)]; twig(P,.055,.018); seg=len(P)-1; LINE.extend((P[i]+(P[i+1]-P[i])*k/8)[:2] for i in range(seg) for k in range(9))
    for i in range(n):
        t=(i+.6)/n*seg; k=min(seg-1,int(t)); f=t-k; p=P[k]+(P[k+1]-P[k])*f; d=P[k+1]-P[k]; a=math.atan2(d.y,d.x); q=1-.55*t/seg; leaf(p.x,p.y,a+(1 if i%2 else -1)*U(.55,.95),L*q*U(.85,1.1),-.3+U(-.06,.06))
    if tip_: p=P[-1]; d=P[-1]-P[-2]; a=math.atan2(d.y,d.x); sbud(p.x+math.cos(a)*.12,p.y+math.sin(a)*.12,a,.40)
def fan(cx,cy,r0,L,a0,a1,n,z=-.45):
    for i in range(n): a=a0+(a1-a0)*(i+.5)/n+U(-.10,.10); leaf(cx+math.cos(a)*r0,cy+math.sin(a)*r0,a,L*U(.85,1.12),z+U(-.08,.08))
if what=='corner':   # 10 × 10, tied at the top right
    fx,fy=10,10; fan(7.5,7.5,.9,1.75,0,math.tau,17); fan(5.3,8.35,.5,1.2,1.6,4.4,7); fan(8.35,5.3,.5,1.2,-3.0,.2,7)
    trail([(5.6,8.4),(4.2,8.95),(2.8,8.75),(1.5,9.05),(.75,8.8)],9,1.05); trail([(8.4,5.6),(8.95,4.2),(8.75,2.8),(9.05,1.5),(8.8,.75)],9,1.05); trail([(6.4,6.4),(5.5,5.6),(4.9,4.6)],4,.85)
    rose(7.55,7.55,1.62,1.,.55,(-.10,-.12)); rose(5.25,8.30,1.02,.86,.35,(-.35,.05)); rose(8.30,5.25,1.02,.86,.35,(.05,-.35)); rbud(3.55,8.95,2.9,.40); rbud(8.95,3.55,-1.35,.40)
    for q in ((6.05,6.65,.62),(5.35,7.05,.50),(6.95,5.75,.60),(4.35,7.75,.50),(7.85,4.05,.50),(6.55,9.05,.52),(9.10,6.50,.52),(4.45,9.0,.40),(9.0,4.45,.40),(2.35,8.9,.44),(8.9,2.35,.44),(6.2,5.35,.40),(9.0,8.95,.5)): sak(*q[:2],q[2],.18)
    for x,y,a in ((5.1,5.75,3.7),(3.2,8.25,3.6),(8.2,3.1,-1.9),(1.9,9.35,2.6),(9.35,1.9,-.9)): sbud(x,y,a,.36)
elif what=='spray':  # 16 × 6, tied right of the middle
    fx,fy=16,6; fan(11.3,3.0,.9,1.55,0,math.tau,15); fan(9.2,3.1,.4,1.1,2.0,4.2,6); fan(13.3,3.0,.4,1.1,-1.1,1.1,6)
    trail([(9.4,3.1),(7.6,3.55),(5.6,2.9),(3.4,3.35),(1.4,2.85),(.7,2.95)],14,1.15); trail([(13.2,3.0),(14.1,3.3),(15.0,2.9),(15.35,2.8)],4,.85)
    rose(11.3,3.05,1.50,1.,.55,(0,-.12)); rose(9.05,3.15,1.0,.86,.35,(-.35,0)); rose(13.35,2.95,.92,.80,.35,(.38,0)); rbud(6.55,3.55,2.7,.40); rbud(14.75,3.35,.5,.34)
    for q in ((10.1,1.75,.55),(9.95,4.45,.52),(12.45,4.5,.50),(12.6,1.6,.54),(8.0,2.45,.50),(7.7,3.85,.44),(5.35,2.55,.46),(4.0,3.6,.38),(14.2,2.35,.42),(2.5,2.85,.32)): sak(*q[:2],q[2],.18)
    for x,y,a in ((8.6,4.5,1.9),(6.0,1.95,4.1),(3.1,2.6,3.9),(1.9,3.6,2.4),(13.9,4.1,.9)): sbud(x,y,a,.34)
elif what=='vine':   # 24 × 2.4, the same to both sides, a rose in the middle
    fx,fy=24,2.4
    for m_ in (1,-1): trail([(12+m_*x,1.2+y*m_*.9) for x,y in ((.5,0),(2.2,.28),(4.2,-.25),(6.2,.22),(8.4,-.16),(10.4,.06),(11.2,.0))],19,.80)
    fan(12,1.2,.25,.95,-.7,.7,4); fan(12,1.2,.25,.95,math.pi-.7,math.pi+.7,4); rose(12,1.2,.92,1.,.5)
    for m_ in (1,-1):
        for x,y,q in ((1.35,.35,.36),(1.55,-.42,.32),(3.4,.05,.36),(5.7,.15,.30),(7.7,-.1,.26)): sak(12+m_*x,1.2+y*m_,q,.18)
        sbud(12+m_*4.7,1.2-.45*m_,-1.2 if m_>0 else 1.9,.28); sbud(12+m_*9.3,1.2+.3*m_,1.2 if m_>0 else 4.3,.24)
elif what=='branch': # 11 × 6.6, comes in from the left
    fx,fy=11.8,7.4; P=[Vector(p) for p in ((-.2,6.0,0),(1.3,5.5,.1),(2.6,5.2,.05),(4.0,4.7,0),(5.4,4.45,.1),(6.8,3.9,.05),(8.1,3.6,0),(9.3,2.95,.05),(10.2,2.7,0))]; twig(P,.15,.035,bark); sp_=[]
    for i,side,L in ((1,-1,2.1),(2,1,.9),(3,-1,2.6),(4,1,.95),(5,-1,1.9),(6,1,.9),(7,-1,1.1)):
        p=P[i]; d=Vector((U(.45,.8),side*U(.7,1.),0)).normalized(); q=[p,p+d*L*.4+Vector((.05,0,.05)),p+d*L*.75+Vector((.12,-.1,.08)),p+d*L+Vector((.2,-.3,.05))]; twig(q,.055,.018,bark); sp_+=[(q[1],d),(q[2],d),(q[3],d)]
    sp_+=[(P[i]+(P[i+1]-P[i])*U(.2,.8),Vector((0,1 if i%2 else -1,0))) for i in range(8)]+[(P[8],Vector((1,-.1,0)))]
    big=((3.55,3.55,.86,1.),(6.55,2.75,.74,.9),(1.45,4.15,.62,.8)); done=[(Vector((x,y,0)),r_*1.35) for x,y,r_,b in big]
    for x,y,r_,b in big: fan(x,y,r_*.45,r_*1.25,0,math.tau,9,-.4); rose(x,y,r_,b,.45,(0,-.25))
    for p,d in sp_:
        for _ in range(3):
            s_=U(.36,.54); w=Vector((U(-.8,.8),U(-.8,.8),0))+d*.35; w.z=U(.25,.6); e=p+w*.62
            if any((e.xy-x.xy).length<(s_+y)*.62 for x,y in done): continue
            done.append((e,s_)); face=Vector((w.x*.75+U(-.3,.3),w.y*.75+U(-.3,.3),1.)).normalized(); tube(p,e-face*.08,.016,stem,p+w*.35+Vector((0,-.05,.05))); (flower(e,face,s_,U(.05,.42)) if random.random()<.86 else bud_(e,(w+Vector((0,-.3,.1))).normalized(),s_))
        if random.random()<.5: leaf(p.x,p.y,math.atan2(d.y,d.x)+U(-.9,.9),U(.7,.95),-.2)
elif what=='rose':   # one rose from above, for knobs and marks
    fx=fy=2.3; fan(1.15,1.15,.42,.72,.4,math.tau+.4,3,-.3) if g('leaves',0) else None; rose(1.15,1.15,.88 if g('leaves',0) else .96,1.,0,(0,0))
cd=bpy.data.cameras.new('c'); cd.type='ORTHO'; cd.ortho_scale=max(fx,fy); co=bpy.data.objects.new('c',cd); co.location=(fx/2,fy/2,14); S.collection.objects.link(co); S.camera=co; S.render.resolution_x=g('w',800); S.render.resolution_y=round(g('w',800)*fy/fx)
def sun(d,e,c,a): q=bpy.data.lights.new('s','SUN'); q.energy=e; q.color=c; q.angle=a; o=bpy.data.objects.new('s',q); o.rotation_euler=Vector(d).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(o)
sun((.75,-.85,-.8),g('key',3.3),(1,.975,.955),.12); sun((-.9,.3,.10),g('rim',1.5),(1,.66,.82),.2); w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.80,.72,.82,1); w.node_tree.nodes['Background'].inputs[1].default_value=g('sky',.60)
S.render.engine='CYCLES'; pr=bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type='METAL'; pr.get_devices(); [setattr(d,'use',d.type=='METAL') for d in pr.devices]; S.cycles.device='GPU'; S.cycles.samples=g('spp',48); S.cycles.use_denoising=True; S.render.film_transparent=True; S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'; S.view_settings.view_transform='Standard'; S.view_settings.exposure=g('ev',0.); S.render.filepath=A['out']; bpy.ops.render.render(write_still=True); print('.. done',A['out'],len(bpy.data.objects))
