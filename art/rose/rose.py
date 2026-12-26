# A white rose, made petal by petal. bloom 0 = bud, 1 = open.
import time; t0=time.time()
import bpy, sys, math, numpy as np
A=dict(a.split('=',1) for a in sys.argv[sys.argv.index('--')+1:]); g=lambda k,d:type(d)(A.get(k,d))
S=bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
N=g('n',38); NU,NV=33,29
rs=np.random.RandomState(g('seed',7)); R=rs.rand(N,12)
sm=lambda a,b,x: (lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); mix=lambda a,b,t:a+(b-a)*t
def petal(i,bl):
    t=i/(N-1); u=np.linspace(-1,1,NU)[None,:]; v=np.linspace(0,1,NV)[:,None]; r=R[i]
    o=np.clip((bl-.42*(1-t))/.58,0,1)**1.25; o=o*o*(3-2*o)*.6+o*.4          # the outside opens first
    o=o*mix(.55,1,t)+0*bl
    th=i*2.39996+.25*(r[0]-.5)+ (1-bl)*.5
    W=mix(1.75,.80,t**.7)*mix(1.12,1,o)                         # half the angle it covers
    Ln=mix(.62,1.12,t**.8)*(1+.10*(r[1]-.5))*mix(.92,1,o)
    r0=mix(.012,.115,t)                                         # where it is attached
    edge=1-.30*np.abs(u)**3.2-.05*np.abs(u)**1.5+.035*np.exp(-(u/.16)**2)*sm(.2,.7,t) # rounded, with a small point
    # how far it leans out along its length: belly, upright, curled lip
    base=mix(.62,mix(.55,1.30,t**1.1),o); mid=mix(-.20,mix(-.12,.98,t**1.25),o); lip=mix(-.42,mix(.10,2.25,t**.75),o)
    lean=np.where(v<.45, mix(base,mid,sm(0,.45,v)), mix(mid,lip,sm(.62,1.0,v)**1.35))
    lean=lean+o*t*.34*np.abs(u)**2.6*sm(.35,1,v)*(.6+.8*r[2])              # sides roll back too
    lean=lean+o*(.10+.16*t)*np.sin(u*(3.2+2.4*r[3])+6.28*r[4])*sm(.45,1,v)  # no two the same
    d=Ln*edge/(NV-1); rho=r0+np.concatenate([0*u,np.cumsum((np.sin(lean)*d)[1:],0)]); z=np.concatenate([0*u,np.cumsum((np.cos(lean)*d)[1:],0)])
    w=mix(.62,1,sm(0,.55,v))
    rho=np.maximum(rho+ .030*u*sm(.05,.4,v)*(1.1-.5*t) ,.004+.02*(u+1)*.5) + .0025*i/N   # one side under its neighbour, the other over it
    a=th+u*W*w*(1-.10*sm(.6,1,v)*o*t)
    z=z-mix(0,.10,t)*o+ (1-t)*.035
    c=.02*o*t*np.sin(u*5+r[5]*6.28)*sm(.6,1,v); z=z+c
    return np.stack([rho*np.cos(a),rho*np.sin(a),z],-1)
F=[(j*NU+i,j*NU+i+1,(j+1)*NU+i+1,(j+1)*NU+i) for j in range(NV-1) for i in range(NU-1)]
def leaf(k,bl):
    n=[25,15]; u=np.linspace(-1,1,n[1])[None,:]; v=np.linspace(0,1,n[0])[:,None]; q=[(-2.62,.98,.0),(-.42,1.02,.05),(1.28,.92,-.03),(2.55,.8,.0)][k]; a,L,dz=q
    wd=.30*L*np.sin(np.pi*np.clip(v,0,1)**.78)**.82*(1-.25*v); s=.30+v*L*mix(.72,1,sm(0,.7,bl)); y=u*wd*(1+.05*np.sin(v*46)*np.abs(u)**4)
    up=mix(.9,.10,sm(0,.8,bl)); z=dz-.02+ (v**1.4)*L*up*.55-.26*L*v**2.4*sm(.2,1,bl)+.42*np.abs(y)*(1-.3*v)+.012*np.sin(v*38+np.abs(u)*3)*np.abs(u); s=s*mix(.55,1,sm(0,.8,bl)); return np.stack([s*np.cos(a)-y*np.sin(a),s*np.sin(a)+y*np.cos(a),z],-1),n
def obj(name,P,nu,mat,thick,sub=1):
    f=[(j*nu+i,j*nu+i+1,(j+1)*nu+i+1,(j+1)*nu+i) for j in range(P.shape[0]-1) for i in range(nu-1)]; me=bpy.data.meshes.new(name); me.from_pydata(P.reshape(-1,3).tolist(),[],f); uv=me.uv_layers.new(); nv=P.shape[0]
    for p in me.polygons:
        p.use_smooth=True
        for l in p.loop_indices: x=me.loops[l].vertex_index; uv.data[l].uv=((x%nu)/(nu-1),(x//nu)/(nv-1))
    o=bpy.data.objects.new(name,me); S.collection.objects.link(o); me.materials.append(mat); m=o.modifiers.new('t','SOLIDIFY'); m.thickness=thick; m.offset=0; m=o.modifiers.new('s','SUBSURF'); m.levels=m.render_levels=sub; return o
def nodes(m): m.use_nodes=True; n=m.node_tree; return n,n.nodes,n.links
def white():
    m=bpy.data.materials.new('petal'); nt,n,l=nodes(m); b=n['Principled BSDF']; uv=n.new('ShaderNodeUVMap'); sp=n.new('ShaderNodeSeparateXYZ'); l.new(uv.outputs[0],sp.inputs[0]); cr=n.new('ShaderNodeValToRGB'); e=cr.color_ramp.elements; e[0].color=(.80,.80,.52,1); e[0].position=.0; e[1].color=(.965,.955,.93,1); e[1].position=.62; k=cr.color_ramp.elements.new(.3); k.color=(.93,.90,.78,1); l.new(sp.outputs[1],cr.inputs[0]); l.new(cr.outputs[0],b.inputs['Base Color'])
    b.inputs['Roughness'].default_value=.52; b.inputs['Subsurface Weight'].default_value=.55; b.inputs['Subsurface Radius'].default_value=(1,.86,.62); b.inputs['Subsurface Scale'].default_value=.055; b.inputs['Sheen Weight'].default_value=.18; b.inputs['Specular IOR Level'].default_value=.32
    no=n.new('ShaderNodeTexNoise'); mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(46,2.2,1); l.new(uv.outputs[0],mp.inputs[0]); l.new(mp.outputs[0],no.inputs[0]); no.inputs['Detail'].default_value=4; bu=n.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=.10; bu.inputs['Distance'].default_value=.01; l.new(no.outputs[0],bu.inputs['Height']); l.new(bu.outputs[0],b.inputs['Normal']); return m
def green():
    m=bpy.data.materials.new('leaf'); nt,n,l=nodes(m); b=n['Principled BSDF']; uv=n.new('ShaderNodeUVMap'); sp=n.new('ShaderNodeSeparateXYZ'); l.new(uv.outputs[0],sp.inputs[0]); M=lambda op,a,c=0.: (lambda q:(q,[l.new(x,q.inputs[i]) if hasattr(x,'links') else setattr(q.inputs[i],'default_value',x) for i,x in enumerate((a,c))])[0].outputs[0])((lambda q:(setattr(q,'operation',op),q)[1])(n.new('ShaderNodeMath')))
    d=M('ABSOLUTE',M('SUBTRACT',sp.outputs[0],.5)); vein=M('SINE',M('MULTIPLY',M('SUBTRACT',sp.outputs[1],M('MULTIPLY',d,.7)),62.)); h=M('ADD',M('MULTIPLY',M('POWER',M('ABSOLUTE',vein),6.),.35),M('MULTIPLY',M('LESS_THAN',d,.018),.8)); cr=n.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color=(.018,.078,.038,1); cr.color_ramp.elements[1].color=(.10,.24,.10,1); l.new(h,cr.inputs[0]); l.new(cr.outputs[0],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.36; bu=n.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=.25; bu.inputs['Distance'].default_value=.02; bu.invert=True; l.new(h,bu.inputs['Height']); l.new(bu.outputs[0],b.inputs['Normal']); return m
W_,G_=white(),green(); made=[]
def build(bl):
    for o in made: me=o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
    made.clear()
    for i in range(N): made.append(obj('p%d'%i,petal(i,bl),NU,W_,.010,g('sub',1)))
    if g('leaves',1):
        for k in range(4): P,n=leaf(k,bl); made.append(obj('l%d'%k,P,n[1],G_,.008,g('sub',1)))
def area(loc,size,power,col,to=(0,0,.35)):
    L=bpy.data.lights.new('a','AREA'); L.size=size; L.energy=power; L.color=col; o=bpy.data.objects.new('a',L); o.location=loc; from mathutils import Vector; o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(o)
from mathutils import Vector
el=math.radians(g('el',58.)); az=math.radians(g('az',-90.)); D=6; T=Vector((0,0,g('tz',.38)))
cam=bpy.data.cameras.new('c'); cam.lens=85; co=bpy.data.objects.new('c',cam); co.location=T+Vector((math.cos(el)*math.cos(az),math.cos(el)*math.sin(az),math.sin(el)))*D; co.rotation_euler=(T-co.location).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(co); S.camera=co; cam.type='ORTHO'; cam.ortho_scale=g('zoom',2.7)
area((-2.6,-1.6,3.6),1.6,g('key',150.),(1,.955,.89)); area((3.2,-1.2,1.6),2.5,g('fill',34.),(.62,.78,1)); area((1.4,3.2,1.8),1.4,g('rim',95.),(.82,.90,1))
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.55,.68,.85,1); w.node_tree.nodes['Background'].inputs[1].default_value=g('sky',.20)
S.render.engine='CYCLES'; pr=bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type='METAL'; pr.get_devices(); [setattr(d,'use',d.type=='METAL') for d in pr.devices]; S.cycles.device='GPU'; S.cycles.samples=g('spp',64); S.cycles.use_denoising=True; S.cycles.denoiser='OPENIMAGEDENOISE'; S.cycles.max_bounces=8
S.render.film_transparent=True; S.render.resolution_x=S.render.resolution_y=g('w',500); S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'; S.view_settings.view_transform=A.get('view','AgX'); S.view_settings.look=A.get('look','AgX - Medium High Contrast'); S.view_settings.exposure=g('ev',.35)
if g('loose',0): # one petal turning over
    P=petal(33,1.); c=P.reshape(-1,3).mean(0); P=P-c; u,sv,vt=np.linalg.svd(P.reshape(-1,3)[::7],full_matrices=False); P=P@vt.T; P=P/np.abs(P).max()*.95; ax=np.array([.86,.42,.28]); ax/=np.linalg.norm(ax); n=g('loose',0)
    from mathutils import Matrix
    o=obj('one',P,NU,W_,.018,2)
    for k in range(n): o.matrix_world=Matrix.Translation((0,0,g('tz',.38)))@Matrix.Rotation(2*math.pi*k/n,4,Vector(ax))@Matrix.Rotation(.5,4,'Z'); S.render.filepath='%s%02d.png'%(A['out'],k); bpy.ops.render.render(write_still=True); print('DONE',k)
    sys.exit()
for k,b in enumerate(A.get('bloom','1').split(',')): build(float(b)); S.render.filepath='%s%s.png'%(A['out'],('_%03d'%k) if ',' in A.get('bloom','1') else ''); bpy.ops.render.render(write_still=True); print('DONE',b,'%.1fs'%(time.time()-t0)); t0=time.time()
