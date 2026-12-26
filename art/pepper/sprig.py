# The flowers around Glide's window in Pepper mode: a hanging blossom branch with two peppers, and one flower on its own. (blender -b --factory-startup -P sprig.py -- what=branch out=… w=… spp=…)
import bpy, sys, math, random
from mathutils import Vector, Matrix
A=dict(a.split('=',1) for a in sys.argv[sys.argv.index('--')+1:]); g=lambda k,d:type(d)(A.get(k,d)); S=bpy.context.scene; U=random.uniform
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
random.seed(g('seed',4))
def mat(n,c,rough=.5,**k):
    m=bpy.data.materials.new(n); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=rough
    for q,v in k.items(): b.inputs[q.replace('_',' ')].default_value=v
    return m
def mesh(n,v,f,m,sub=0):
    me=bpy.data.meshes.new(n); me.from_pydata([tuple(x) for x in v],[],f); me.materials.append(m); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); o=bpy.data.objects.new(n,me); S.collection.objects.link(o)
    if sub: q=o.modifiers.new('s','SUBSURF'); q.levels=q.render_levels=sub
    return o
# petals: white, pink towards the heart, and light shines through them
pet=mat('petal',(.95,.92,.94),.5,Sheen_Weight=.2); t=pet.node_tree; n,l=t.nodes,t.links; b=n['Principled BSDF']; at=n.new('ShaderNodeAttribute'); at.attribute_name='r'; cr=n.new('ShaderNodeValToRGB'); e=cr.color_ramp.elements; e[0].color=(.86,.20,.40,1); e[0].position=.05; e[1].color=(.98,.965,.975,1); e[1].position=.46; k=e.new(.20); k.color=(.96,.68,.79,1); l.new(at.outputs['Fac'],cr.inputs[0]); l.new(cr.outputs[0],b.inputs['Base Color']); tr=n.new('ShaderNodeBsdfTranslucent'); l.new(cr.outputs[0],tr.inputs[0]); mx=n.new('ShaderNodeMixShader'); mx.inputs[0].default_value=.38; l.new(b.outputs[0],mx.inputs[1]); l.new(tr.outputs[0],mx.inputs[2]); l.new(mx.outputs[0],n['Material Output'].inputs[0])
fil=mat('thread',(.92,.62,.70),.5); tip=mat('tip',(.95,.62,.16),.6); cup=mat('cup',(.34,.07,.11),.5); bark=mat('bark',(.10,.055,.05),.8); leaf=mat('leaf',(.10,.26,.08),.45); chil=mat('chili',(.58,.008,.05),.2,Coat_Weight=.8); stem=mat('stem',(.12,.30,.07),.45); bud=mat('bud',(.90,.42,.56),.45)
t=bark.node_tree; no=t.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=9; bu=t.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=.6; bu.inputs['Distance'].default_value=.03; t.links.new(no.outputs[0],bu.inputs['Height']); t.links.new(bu.outputs[0],t.nodes['Principled BSDF'].inputs['Normal'])
def petal(R,o,s,cupness,open_):
    nu,nv=7,9; v,f,r=[],[],[]; tw=U(-.12,.12)
    for j in range(nv):
        y=j/(nv-1); wd=(math.sin(min(1,y*1.12)**.72*math.pi*.80)*.50+.05)*(1 if y<.99 else .80)
        for i in range(nu):
            x=i/(nu-1)*2-1; notch=.13*math.exp(-(x/.30)**2)*max(0,(y-.7)/.3)**2; z=cupness*(y**1.5*.42+x*x*wd*.55)+.05*math.sin(y*7+x*3+tw*20)*y; p=Vector((x*wd+tw*y*y,.05+y*(1-notch),z)); p=Matrix.Rotation(open_,3,'X')@p; v.append(o+R@(p*s)); r.append(y)
    for j in range(nv-1):
        for i in range(nu-1): a=j*nu+i; f.append((a,a+1,a+nu+1,a+nu))
    ob=mesh('petal',v,f,pet,1); q=ob.data.attributes.new('r','FLOAT','POINT'); q.data.foreach_set('value',r)
def tube(p0,p1,r,m,mid=None):
    c=bpy.data.curves.new('t','CURVE'); c.dimensions='3D'; c.bevel_depth=1; c.bevel_resolution=2; sp=c.splines.new('NURBS'); pts=[p0,mid,p1] if mid else [p0,p1]; sp.points.add(len(pts)-1); sp.use_endpoint_u=True; sp.order_u=min(3,len(pts))
    for a,p in zip(sp.points,pts): a.co=(*p,1); a.radius=r
    c.materials.append(m); o=bpy.data.objects.new('t',c); S.collection.objects.link(o)
def ball(p,r,m,sc=(1,1,1),R=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=10,radius=r,location=p); o=bpy.context.object; o.scale=sc; o.data.materials.append(m); bpy.ops.object.shade_smooth()
    if R: o.rotation_mode='QUATERNION'; o.rotation_quaternion=R.to_quaternion()
def flower(o,d,s,open_=.25):
    R=d.to_track_quat('Z','Y').to_matrix()@Matrix.Rotation(U(0,6.28),3,'Z')
    for k in range(5): petal(R@Matrix.Rotation(k*math.tau/5+U(-.07,.07),3,'Z'),o,s*U(.94,1.05),U(.75,1.15),open_+U(-.08,.08))
    for k in range(17): a=k*2.4; q=.10+.30*(k/17)**.6; e=o+R@(Vector((math.cos(a)*q,math.sin(a)*q,.30+.10*U(-1,1)))*s); tube(o,e,.0085*s,fil); ball(e,.030*s,tip)
    ball(o-R@Vector((0,0,.05*s)),.10*s,cup,(1,1,1.5),R)
def bud_(o,d,s): R=d.to_track_quat('Z','Y').to_matrix(); ball(o,.24*s,bud,(1,1,1.35),R); ball(o-R@Vector((0,0,.24*s)),.13*s,cup,(1,1,1.4),R)
if g('what','branch')=='flower':
    flower(Vector((0,0,0)),Vector((0,0,1)),1.,.18); cam=(0,0,10); sc=2.42; S.render.resolution_x=S.render.resolution_y=g('w',256)
else:
    P=[Vector(p) for p in ((-5.6,2.9,0),(-4.2,2.45,.1),(-2.9,2.25,.05),(-1.5,1.75,.0),(-.1,1.55,.1),(1.3,1.0,.05),(2.6,.75,.0),(3.9,.15,.05),(4.9,-.15,.0))]
    c=bpy.data.curves.new('b','CURVE'); c.dimensions='3D'; c.bevel_depth=1; c.bevel_resolution=4
    def spline(pts,r0,r1):
        sp=c.splines.new('NURBS'); sp.points.add(len(pts)-1); sp.use_endpoint_u=True; sp.order_u=4 if len(pts)>3 else 3
        for i,(a,p) in enumerate(zip(sp.points,pts)): a.co=(*p,1); a.radius=(r0+(r1-r0)*i/(len(pts)-1))*U(.88,1.14)
    spline(P,.15,.035); spots=[]
    for i,side,L in ((1,-1,1.5),(2,1,1.2),(3,-1,1.9),(4,1,1.1),(5,-1,1.3),(6,1,.9),(7,-1,.8)):
        p=P[i]; d=Vector((U(.55,.95),side*U(.6,1.),U(-.2,.3))).normalized(); q=[p,p+d*L*.4+Vector((.05,0,.05)),p+d*L*.75+Vector((.12,-.05,.08)),p+d*L+Vector((.22,-.14,.05))]; spline(q,.055,.018); spots+=[(q[1],d),(q[2],d),(q[3],d)]
    spots+=[(P[i]+(P[i+1]-P[i])*U(.2,.8),Vector((0,1 if i%2 else -1,.2))) for i in range(8)]+[(P[8],Vector((1,-.1,0)))]
    c.materials.append(bark); o=bpy.data.objects.new('b',c); S.collection.objects.link(o); done=[]
    for p,d in spots:
        for _ in range(random.choice((2,3,3))):
            s=U(.40,.60); w=Vector((U(-.8,.8),U(-.8,.8),0))+d*.35; w.z=U(.25,.6); e=p+w*.62
            if any((e.xy-x.xy).length<(s+y)*.62 for x,y in done) or any((e.xy-Vector(q)).length<s*.75+.32 for q in ((-.95,.95),(-.95,.3),(2.05,.35),(2.05,-.2))): continue
            done.append((e,s)); face=Vector((w.x*.75+U(-.3,.3),w.y*.75+U(-.3,.3),1.)).normalized(); tube(p,e-face*.08,.016,stem,p+w*.35+Vector((0,-.05,.05))); (flower(e,face,s,U(.05,.42)) if random.random()<.86 else bud_(e,(w+Vector((0,-.3,.1))).normalized(),s))
        if random.random()<.45:
            e=p+Vector((U(-.6,.6),U(-.7,.2),U(-.3,.1))); d2=(e-p).normalized(); R=d2.to_track_quat('Y','Z').to_matrix(); v,f=[],[]
            for j in range(9):
                y=j/8; w=math.sin(y**.8*math.pi)*.20
                for i in range(5): x=i/2-1; v.append(p+R@Vector((x*w,.1+y*.95,.07*abs(x)*w*6-.22*y*y)))
            for j in range(8):
                for i in range(4): a=j*5+i; f.append((a,a+1,a+6,a+5))
            mesh('leaf',v,f,leaf,1)
    for p,L,b in ((P[3]+Vector((.55,-.15,.25)),1.55,.35),(P[5]+Vector((.75,-.12,.25)),1.25,-.3)): # the peppers
        v,f=[],[]; top=p+Vector((0,-.42,.1)); tube(p,top,.035,stem,p+Vector((.06,-.25,.08))); N=20; M=26
        for j in range(M+1):
            y=j/M; r=.235*(min(1,(y+.02)*9)**.5)*(1-y**2.3)**.75+.004; cen=top+Vector((b*y*y*1.0,-y*L,0))
            for i in range(N): a=i/N*math.tau; v.append(cen+Vector((math.cos(a)*r,0,math.sin(a)*r)))
        for j in range(M):
            for i in range(N): f.append((j*N+i,j*N+(i+1)%N,(j+1)*N+(i+1)%N,(j+1)*N+i))
        mesh('chili',v,f,chil,1); ball(top+Vector((0,.0,0)),.21,stem,(1.04,.42,1.04))
    cam=(-.1,.45,14); sc=10.9; S.render.resolution_x=g('w',1200); S.render.resolution_y=int(g('w',1200)*.60)
cd=bpy.data.cameras.new('c'); cd.type='ORTHO'; cd.ortho_scale=sc; co=bpy.data.objects.new('c',cd); co.location=cam; S.collection.objects.link(co); S.camera=co
def sun(d,e,c,a): q=bpy.data.lights.new('s','SUN'); q.energy=e; q.color=c; q.angle=a; o=bpy.data.objects.new('s',q); o.rotation_euler=Vector(d).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(o)
sun((.5,-.8,-1),g('key',2.6),(1,.97,.98),.15); sun((-.9,.3,.35),g('rim',2.4),(1,.62,.78),.2); w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.62,.55,.72,1); w.node_tree.nodes['Background'].inputs[1].default_value=g('sky',.55)
S.render.engine='CYCLES'; pr=bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type='METAL'; pr.get_devices(); [setattr(d,'use',d.type=='METAL') for d in pr.devices]; S.cycles.device='GPU'; S.cycles.samples=g('spp',48); S.cycles.use_denoising=True; S.render.film_transparent=True; S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'; S.view_settings.view_transform='Standard'; S.view_settings.exposure=g('ev',0.); S.render.filepath=A['out']; bpy.ops.render.render(write_still=True); print('.. done',A['out'],len(bpy.data.objects))
