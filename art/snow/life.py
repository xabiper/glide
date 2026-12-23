# the people, the dog and the sleigh: every step of a walk next to each other in one picture, looking right  (blender -b -P life.py -- life.exr)
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc=bpy.context.scene; T=2.2; N=16; ROWS=6
rad=math.radians; R2=lambda a:(math.sin(a),-math.cos(a)) # a limb hanging down, swung forward by a
def ball(m,c,r,k=(1,1,1),n=14):
    me=M(m,smooth=True); me.grid([[(c[0]+math.sin(b)*math.cos(a)*r*k[0],c[1]+math.sin(b)*math.sin(a)*r*k[1],c[2]+math.cos(b)*r*k[2]) for a in[i/n*2*math.pi for i in range(n+1)]] for b in[max(1e-3,min(math.pi-1e-3,j/8*math.pi)) for j in range(9)]])
def limb(m,a,b,r0,r1): # a rounded stick
    M(m,smooth=True); d=V3(b)-V3(a); L=d.length or 1e-4; d/=L; s=d.orthogonal().normalized(); t=d.cross(s); rows=[]
    for k,q in((-r0*.98,.2),(-r0*.7,.71),(0,1)): rows.append((V3(a)+d*k,r0*q))
    for k,q in((0,1),(r1*.7,.71),(r1*.98,.2)): rows.append((V3(b)+d*k,r1*q))
    M(m).grid([[tuple(c+(s*math.cos(x)+t*math.sin(x))*r) for x in[i/10*2*math.pi for i in range(11)]] for c,r in rows])
def lathe(m,x,y,prof,sq=.72,lean=0):
    M(m,smooth=True).grid([[(x+math.cos(a)*r+lean*z_,y+math.sin(a)*r*sq,z) for a in[i/16*2*math.pi for i in range(17)]] for z,r,z_ in[(z,r,z-prof[0][0]) for z,r in prof]])
def person(ox,oz,ph,h=1.76,coat='coat1',hat='hat1',leg='leg1',long=.0,scarf=None,brim=False,lantern=False,sled=False,big=1.):
    k=h/1.76; A=lambda x,y,z:(ox+x*k,y*k,oz+z*k); hip=.88+.022*math.cos(2*ph)
    for sg in(-1,1):
        p=ph+(0 if sg>0 else math.pi); th=rad(27)*math.sin(p); kn=rad(8)+rad(46)*max(0,math.sin(p+1.9))**1.3; y=.07*sg; dx,dz=R2(th); K=(dx*.42,y,hip+dz*.42); dx,dz=R2(th-kn); F=(K[0]+dx*.42,y,K[2]+dz*.42)
        limb(leg,A(0,y,hip),A(*K),.078*k,.065*k); limb(leg,A(*K),A(*F),.065*k,.05*k); f=th-kn+rad(90)+rad(12)*max(0,math.sin(p+2.4)); limb('boot',A(F[0]-.03,y,F[2]-.0),A(F[0]+.15*math.sin(f),y,max(.045,F[2]-.01-.15*math.cos(f))),.056*k,.05*k)
        a=rad(6)+rad(22)*math.sin(p+math.pi)*(.25 if (lantern or sled) and sg<0 else 1); dx,dz=R2(a); S=(.02,.225*sg,1.40+hip-.88); E_=(S[0]+dx*.29,.265*sg,S[2]+dz*.29); dx,dz=R2(a+rad(24 if not(lantern and sg<0) else 62)); H_=(E_[0]+dx*.26,.25*sg,E_[2]+dz*.26)
        if sled and sg<0: H_=(-.42,.12*sg,.86)
        limb(coat,A(*S),A(*E_),.072*k,.06*k); limb(coat,A(*E_),A(*H_),.058*k,.045*k); ball('skinp' if not brim else 'boot',A(*H_),.045*k)
        if lantern and sg<0: LN.append((A(H_[0],H_[1],H_[2]-.2)))
    z=hip-.88; bot=.80-long; lathe(coat,ox+.0,0,[(oz+q*k,r*k) for q,r in((bot+z,.215+long*.16),(bot+.02+z,.225+long*.16),(.95+z,.20),(1.15+z,.195),(1.36+z,.215),(1.46+z,.17),(1.51+z,.08))],sq=.98,lean=.05)
    if scarf: lathe(scarf,ox+.035*k,0,[(oz+q*k,r*k) for q,r in((1.44+z,.10),(1.47+z,.125),(1.53+z,.12),(1.56+z,.08))],sq=.95); limb(scarf,A(-.08,-.09,1.48+z),A(-.20-.05*math.sin(ph*2),-.12,1.30+z+.03*math.cos(ph*2)),.04*k,.05*k)
    hz=1.645+z; ball('skinp',A(.05,0,hz),.108*k*big,(1,.88,1.12)); ball('skinp',A(.155*big,0,hz-.01),.022*k)
    if brim: lathe(hat,ox+.05*k,0,[(oz+q*k,r*k) for q,r in((1.70+z,.19),(1.715+z,.19),(1.72+z,.115),(1.80+z,.108),(1.84+z,.06))],sq=.95)
    else: lathe(hat,ox+.045*k,0,[(oz+(hz+q*big)*k,r*k*big) for q,r in((.02,.118),(.06,.125),(.115,.105),(.155,.06),(.17,.02))],sq=.92); ball('pom',A(.04,0,hz+.19*big),.045*k*big)
def beast(ox,oz,ph,L=.62,leg=.34,body=.12,neck=.16,head=.15,mat='fur',antl=False,gallop=False,tail=.22,y=0,up_=0.,s=1.):
    A=lambda x,yy,z:(ox+x*s,y+yy*s,oz+z*s); b=.025*math.cos(2*ph)*(2 if gallop else 1); top=leg+body*.8+b+up_
    limb(mat,A(-L/2,0,top),A(L/2,0,top+.02),body*.92,body*1.06); ball(mat,A(0,0,top-.01),body*1.02,(2.0,.9,1))
    for i,(x,sg,o) in enumerate(((L/2-.02,-1,0),(L/2-.02,1,math.pi*(.28 if gallop else 1)),(-L/2+.02,-1,math.pi*(1.1 if gallop else 1)),(-L/2+.02,1,math.pi*(1.38 if gallop else 0)))):
        p=ph+o; a=rad(38 if gallop else 24)*math.sin(p); kn=rad(12)+rad(60 if gallop else 42)*max(0,math.sin(p+1.8)); front=x>0; yy=body*.55*sg; dx,dz=R2(a); K=(x+dx*leg*.5,yy,top-.02+dz*leg*.5); dx,dz=R2(a-kn if front else a-kn*.9); F=(K[0]+dx*leg*.5,yy,K[2]+dz*leg*.5); limb(mat,A(x,yy,top-.02),A(*K),body*.5,body*.32); limb(mat,A(*K),A(*F),body*.3,body*.2); ball('boot' if antl else mat,A(F[0]+.01,yy,F[2]),body*.27,(1.3,1,.8))
    n0=(L/2+.02,0,top+.05); n1=(L/2+neck*.75,0,top+neck+.04+.015*math.sin(2*ph)); limb(mat,A(*n0),A(*n1),body*.72,body*.5); h1=(n1[0]+head,0,n1[2]-head*.18); limb(mat,A(*n1),A(*h1),body*.52,body*.27); ball('nose' if antl else 'boot',A(h1[0]+body*.22,0,h1[2]),body*.17)
    for sg in(-1,1): limb(mat,A(n1[0]-.02,sg*body*.35,n1[2]+body*.3),A(n1[0]-.06,sg*body*.62,n1[2]+body*.75),body*.16,body*.09)
    limb(mat if not antl else 'pom',A(-L/2-body*.5,0,top+.03),A(-L/2-body*.5-tail*.7,.04*math.sin(ph*2),top+.03+tail*(.75 if not antl else .3)),body*.24,body*.13)
    if antl:
        for sg in(-1,1):
            q=[(n1[0]-.01,sg*.05,n1[2]+.09),(n1[0]-.12,sg*.13,n1[2]+.30),(n1[0]-.06,sg*.2,n1[2]+.52)]; limb('horn',A(*q[0]),A(*q[1]),.018,.015); limb('horn',A(*q[1]),A(*q[2]),.015,.009); limb('horn',A(*q[1]),A(q[1][0]+.12,q[1][1]+sg*.02,q[1][2]+.1),.013,.008); limb('horn',A(*q[0]),A(q[0][0]+.12,q[0][1]+sg*.03,q[0][2]+.13),.013,.008)
        limb('harness',A(-L*.1,-body*.95,top-body*.2),A(-L*.1,-body*.7,top+body*.8),.02,.02); limb('harness',A(L/2,-body*.98,top-.02),A(-L*.75,-body*.98,top-.02),.013,.013)
LN=[]
for c in range(N):
    ph=c/N*2*math.pi; X0=lambda r:(c*T+T/2,-(r+1)*T+.06)
    person(*X0(0),ph,1.80,'coat1','hat1','leg1',.26,brim=True); person(*X0(1),ph,1.68,'coat2','hat2','leg2',.34,scarf='scarf',lantern=True)
    person(*X0(2),ph*1,1.16,'coat3','hat3','leg1',.06,scarf='scarf2',big=1.22); beast(*X0(3),ph); x,z=X0(4); beast(x-.05,z+.18,ph,L=.92,leg=.74,body=.185,neck=.38,head=.27,mat='deer',antl=True,gallop=True,tail=.12)
# the sleigh with its driver, once
x,z=T*.5,-6*T+.3; m='sled'
sd=[(-.85,.42),(-.95,1.02),(-.78,1.10),(-.62,.86),(-.1,.74),(.35,.70),(.62,.86),(.80,1.05),(.88,1.0),(.70,.52),(.5,.36),(-.6,.32)]
for y in(-.38,.38): M(m).poly([(x+a,y,z+b) for a,b in sd][::1 if y>0 else -1]); [limb('gold2',(x+a[0],y*1.03,z+a[1]),(x+b[0],y*1.03,z+b[1]),.022,.022) for a,b in zip(sd[1:9],sd[2:10])]; rn=[(-1.0,.10),(-.5,.06),(.5,.06),(.95,.12),(1.12,.32),(1.02,.46)]; [limb('gold2',(x+a[0],y*.9,z+a[1]),(x+b[0],y*.9,z+b[1]),.025,.025) for a,b in zip(rn[:-1],rn[1:])]; [limb('gold2',(x+q,y*.9,z+.08),(x+q,y*.9,z+.36),.02,.02) for q in(-.5,.45)]
M(m).grid([[(x+a,yy,z+b) for a,b in sd+sd[:1]] for yy in(-.37,.37)])
ball('sack',(x-.52,0,z+1.12),.36,(1,.9,1.05)); limb('sack',(x-.5,0,z+1.4),(x-.46,0,z+1.56),.12,.07); ball('coat4',(x+.06,0,z+1.02),.27,(.95,1,1.15)); limb('coat4',(x+.08,-.2,z+1.18),(x+.42,-.17,z+1.02),.085,.06); ball('pom',(x+.45,-.17,z+1.01),.06); ball('skinp',(x+.1,0,z+1.42),.125); ball('pom',(x+.16,0,z+1.35),.125,(.8,1,1.1)); limb('coat4',(x+.08,0,z+1.52),(x-.12,0,z+1.70),.11,.045); ball('pom',(x-.18,0,z+1.68),.055); lathe('pom',x+.09,0,[(z+1.48,.10),(z+1.50,.14),(z+1.54,.14),(z+1.56,.10)],sq=1)
# the woman's lantern
for p in LN: ball('lantern',(p[0],p[1],p[2]),.065,(1,1,1.3)); limb('boot',(p[0],p[1],p[2]+.07),(p[0],p[1],p[2]+.2),.008,.008)
CO={'coat1':(.05,.06,.085),'hat1':(.045,.04,.04),'leg1':(.045,.045,.055),'boot':(.018,.015,.014),'skinp':(.62,.40,.29),'coat2':(.34,.045,.05),'hat2':(.72,.70,.66),'leg2':(.05,.04,.05),'scarf':(.74,.71,.66),'coat3':(.10,.24,.34),'hat3':(.62,.20,.05),'scarf2':(.60,.42,.07),'pom':(.82,.82,.84),'fur':(.30,.15,.06),'deer':(.23,.12,.065),'horn':(.34,.25,.17),'nose':(.55,.02,.02),'harness':(.45,.05,.04),'sled':(.34,.025,.03),'gold2':(.62,.42,.12),'sack':(.22,.14,.08),'coat4':(.55,.03,.035),'lantern':(1.,.62,.22)}
for k,o in finish():
    sc.collection.objects.link(o); m=bpy.data.materials.new(k); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*CO[k],1); b.inputs['Roughness'].default_value=.8
    if k=='lantern': b.inputs['Emission Color'].default_value=(1,.62,.25,1); b.inputs['Emission Strength'].default_value=1.4
    o.data.materials.append(m)
print('LANTERN',[(round((p[0]%T)/T,3),round((p[2]+2*T)/T,3)) for p in LN])
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.62,.74,.92,1); w.node_tree.nodes['Background'].inputs[1].default_value=.75
sd_=bpy.data.lights.new('s','SUN'); sd_.energy=1.5; sd_.angle=rad(38); so=bpy.data.objects.new('s',sd_); sc.collection.objects.link(so); so.rotation_euler=(rad(48),0,rad(-30))
cd=bpy.data.cameras.new('c'); cam=bpy.data.objects.new('c',cd); sc.collection.objects.link(cam); sc.camera=cam; cd.type='ORTHO'; cd.ortho_scale=N*T; cam.location=(N*T/2,-30,-ROWS*T/2); cam.rotation_euler=(math.pi/2,0,0)
sc.render.engine='CYCLES'; pf=bpy.context.preferences.addons['cycles'].preferences; pf.compute_device_type='METAL'; pf.get_devices()
for d in pf.devices: d.use=d.type=='METAL'
sc.cycles.device='GPU'; sc.cycles.samples=96; sc.cycles.use_denoising=True; sc.cycles.denoiser='OPENIMAGEDENOISE'; sc.render.film_transparent=True; sc.view_settings.view_transform='Standard'
sc.render.resolution_x=N*96; sc.render.resolution_y=ROWS*96; sc.render.resolution_percentage=int(os.environ.get('PCT','100'))
im=sc.render.image_settings; im.file_format='OPEN_EXR'; im.color_depth='16'; im.color_mode='RGBA'; sc.render.filepath=os.path.abspath(sys.argv[sys.argv.index('--')+1]); bpy.ops.render.render(write_still=True)
im.file_format='PNG'; im.color_depth='8'; bpy.data.images['Render Result'].save_render(sc.render.filepath.replace('.exr','.png'),scene=sc)
