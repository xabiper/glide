# ---- what everything is made of, the camera, the light, and the pictures to take
SW=[]
def lift(nt,b): # every colour can turn into its own grey, so that one picture can hold three separate lights
    i=b.inputs['Base Color']; src=i.links[0].from_socket if i.links else None; r=nn(nt,'RGB'); r.outputs[0].default_value=i.default_value; src=src or r.outputs[0]
    g=nn(nt,'SeparateColor'); nt.links.new(src,g.inputs[0]); a=nn(nt,'Math',operation='MULTIPLY_ADD'); nt.links.new(g.outputs[0],a.inputs[0]); a.inputs[1].default_value=.62; h=nn(nt,'Math',operation='MULTIPLY'); nt.links.new(g.outputs[1],h.inputs[0]); h.inputs[1].default_value=.38; nt.links.new(h.outputs[0],a.inputs[2])
    m=nn(nt,'Mix',data_type='RGBA'); m.inputs[0].default_value=0; nt.links.new(src,m.inputs[6]); nt.links.new(a.outputs[0],m.inputs[7]); nt.links.new(m.outputs[2],i); SW.append(m.inputs[0])
def tc(nt,kind='UV',sc_=(1,1,1),rot=(0,0,0)):
    t=nn(nt,'TexCoord'); m=nn(nt,'Mapping'); m.inputs['Scale'].default_value=sc_; m.inputs['Rotation'].default_value=rot; nt.links.new(t.outputs[kind],m.inputs[0]); return m.outputs[0]
def noise(nt,v,s,d=5,r=.55): n=nn(nt,'TexNoise',_Scale=s,_Detail=d,_Roughness=r); nt.links.new(v,n.inputs['Vector']); return n.outputs[0]
def mixc(nt,f,a,b,mode='MIX'):
    m=nn(nt,'Mix',data_type='RGBA',blend_type=mode)
    for k,x in((0,f),(6,a),(7,b)):
        if hasattr(x,'links') or isinstance(x,bpy.types.NodeSocket): nt.links.new(x,m.inputs[k])
        else: m.inputs[k].default_value=x if k==0 else (*x,1)
    return m.outputs[2]
def up(nt,pw=.25,s=1.2): # how much a surface looks at the sky, broken up a little
    g=nn(nt,'NewGeometry'); x=nn(nt,'SeparateXYZ'); nt.links.new(g.outputs['Normal'],x.inputs[0]); n=noise(nt,tc(nt,'Object'),s); a=nn(nt,'Math',operation='MULTIPLY_ADD'); nt.links.new(n,a.inputs[0]); a.inputs[1].default_value=pw; a2=nn(nt,'Math',operation='SUBTRACT'); nt.links.new(x.outputs[2],a2.inputs[0]); a2.inputs[1].default_value=pw/2; nt.links.new(a2.outputs[0],a.inputs[2]); return a.outputs[0]
SNOWC=(.84,.87,.93)
def m_snow(nt,b): o=tc(nt,'Object'); n=noise(nt,o,1.1,8,.62); bump(nt,b,n,.6,.22); nt.links.new(ramp(nt,noise(nt,o,.5,4),[(.3,(.80,.84,.91)),(.7,SNOWC)]).outputs[0],b.inputs['Base Color'])
def m_stone(nt,b):
    v=tc(nt); w=nn(nt,'TexNoise',_Scale=1.9,_Detail=4); nt.links.new(v,w.inputs['Vector']); vm=nn(nt,'VectorMath',operation='MULTIPLY_ADD'); nt.links.new(w.outputs[1],vm.inputs[0]); vm.inputs[1].default_value=(.34,.30,0); nt.links.new(v,vm.inputs[2])
    br=nn(nt,'TexBrick',_Scale=1.); br.inputs['Color1'].default_value=(.085,.08,.078,1); br.inputs['Color2'].default_value=(.30,.275,.245,1); br.inputs['Mortar'].default_value=(.33,.32,.31,1); br.inputs['Mortar Size'].default_value=.022; br.inputs['Mortar Smooth'].default_value=.6; br.inputs['Brick Width'].default_value=.66; br.inputs['Row Height'].default_value=.33; br.offset=.43; br.squash=.7; br.squash_frequency=3; nt.links.new(vm.outputs[0],br.inputs['Vector'])
    c=mixc(nt,.75,br.outputs[0],ramp(nt,noise(nt,v,.9,6,.65),[(.25,(.55,.55,.58)),(.75,(1.25,1.2,1.12))]).outputs[0],'MULTIPLY'); nt.links.new(c,b.inputs['Base Color']); h=nn(nt,'Math',operation='MULTIPLY_ADD'); nt.links.new(br.outputs[1],h.inputs[0]); h.inputs[1].default_value=-1; nt.links.new(noise(nt,v,5,5),h.inputs[2]); bump(nt,b,h.outputs[0],.75,.07)
def plaster(c,dirt=.35):
    def f(nt,b): v=tc(nt); n=noise(nt,tc(nt,'UV',(1,.35,1)),.7,6,.62); nt.links.new(mixc(nt,1.,c,ramp(nt,n,[(.28,(1-dirt,1-dirt,1-dirt)),(.62,(1.04,1.04,1.04))]).outputs[0],'MULTIPLY'),b.inputs['Base Color']); bump(nt,b,noise(nt,v,14,4),.18,.02)
    return f
def wood(a,b_,pl=5.):
    def f(nt,b):
        v=tc(nt,'UV',(6,.5,1)); n=noise(nt,v,1.6,6,.6); g=nn(nt,'TexWave',wave_type='BANDS',bands_direction='X',wave_profile='SAW'); g.inputs['Scale'].default_value=pl/6.283*1.0; g.inputs['Distortion'].default_value=.0; nt.links.new(tc(nt),g.inputs['Vector']); pr=ramp(nt,g.outputs[1],[(.0,(.25,.25,.25)),(.08,(1,1,1)),(1,(.86,.86,.86))])
        nt.links.new(mixc(nt,.8,ramp(nt,n,[(.3,a),(.7,b_)]).outputs[0],pr.outputs[0],'MULTIPLY'),b.inputs['Base Color']); bump(nt,b,n,.4,.03)
    return f
def snowy(base,lo,hi,s=1.2,pw=.3,snowcol=SNOWC,k=(.02,.022,.028)):
    def f(nt,b): u=up(nt,pw,s); r=ramp(nt,u,[(lo,(0,0,0)),(hi,(1,1,1))]); o=tc(nt,'Object'); d=ramp(nt,noise(nt,o,s*2.3,6),[(.3,k),(.7,base)]); nt.links.new(mixc(nt,r.outputs[0],d.outputs[0],snowcol),b.inputs['Base Color'])
    return f
def m_mount(nt,b):
    o=tc(nt,'Object'); u=up(nt,.46,.05); u2=up(nt,.62,.22); a=nn(nt,'Math',operation='ADD'); nt.links.new(u,a.inputs[0]); nt.links.new(u2,a.inputs[1]); r=ramp(nt,a.outputs[0],[(.33,(0,0,0)),(.47,(1,1,1))]) # both add up to about twice the slope
    a.operation='MULTIPLY_ADD'; a.inputs[1].default_value=1; [nt.links.remove(l) for l in list(a.inputs[1].links)]; h=nn(nt,'Math',operation='MULTIPLY'); h.inputs[1].default_value=.5; nt.links.new(u2,h.inputs[0]); h2=nn(nt,'Math',operation='MULTIPLY'); h2.inputs[1].default_value=.5; nt.links.new(u,h2.inputs[0]); nt.links.new(h2.outputs[0],a.inputs[0]); nt.links.new(h.outputs[0],a.inputs[2])
    st=noise(nt,tc(nt,'Object',(.55,.55,1.7),(.10,.16,0)),.035,8,.7); rock=ramp(nt,st,[(.28,(.022,.027,.038)),(.48,(.075,.085,.105)),(.72,(.20,.215,.25))]); nt.links.new(mixc(nt,r.outputs[0],rock.outputs[0],(.78,.83,.92)),b.inputs['Base Color'])
    bump(nt,b,noise(nt,tc(nt,'Object',(1,1,1.8)),.07,11,.72),1.,14.)
def m_spire(nt,b):
    v=tc(nt,'Object'); n=noise(nt,tc(nt,'Object',(1.2,1.2,3.5)),1.5,6,.7); g=nn(nt,'NewGeometry'); x=nn(nt,'SeparateXYZ'); nt.links.new(g.outputs['Normal'],x.inputs[0]); a=nn(nt,'Math',operation='MULTIPLY_ADD'); nt.links.new(x.outputs[0],a.inputs[0]); a.inputs[1].default_value=-.16; nt.links.new(n,a.inputs[2]); nt.links.new(mixc(nt,ramp(nt,a.outputs[0],[(.55,(0,0,0)),(.68,(1,1,1))]).outputs[0],(.032,.034,.042),SNOWC),b.inputs['Base Color'])
SNW=(0.,)
MB={'snow':m_snow,'stone':m_stone,'orange':plaster((.40,.155,.022)),'cream':plaster((.60,.52,.40),.22),'grey':plaster((.27,.28,.31)),'white':plaster((.66,.66,.67),.2),'darkwood':wood((.012,.009,.008),(.05,.036,.028)),'brown':wood((.045,.022,.013),(.12,.062,.036)),'redwood':wood((.075,.028,.014),(.19,.078,.038)),'spire':m_spire,'quay':m_stone,'ground':snowy((.05,.05,.055),.45,.62,1.2,.25),'flat':snowy((.05,.05,.055),.3,.5),'mountain':m_mount,'needle':snowy((.022,.036,.026),2,3,.6),'fneedle':snowy((.016,.027,.024),2,3,.6)}
CO={'stonelight':(.36,.34,.32),'slate':(.05,.05,.06),'gold':(.55,.36,.10),'clock':(.035,.035,.04),'iron':(.02,.02,.022),'dark2':(.018,.018,.02),'frame':(.5,.5,.5),'brick':(.20,.10,.075),'bark':(.035,.03,.028),'ice':(.62,.70,.80),'green':(.028,.06,.045),'carw':(.55,.56,.58),'cargrey':(.16,.17,.19),'carred':(.22,.02,.02),'cardark':(.02,.022,.03),'boatw':(.60,.61,.63),'skin':(.35,.22,.16),'needle_s':SNOWC,'fneedle_s':(.72,.78,.88),'bark_s':SNOWC}
PN=[]; LG_=[]
def paneMat(k):
    m=mat(k,(.012,.015,.02),.12); nt=m.node_tree; b=nt.nodes['Principled BSDF']; b.inputs['Specular IOR Level'].default_value=.6
    if k=='lampglass': b.inputs['Base Color'].default_value=(.5,.5,.5,1); s=nn(nt,'Value'); s.outputs[0].default_value=0; nt.links.new(s.outputs[0],b.inputs['Emission Strength']); PN.append((4,b.inputs['Emission Color'],s.outputs[0]))
    if k[4:].isdigit():
        g=nn(nt,'NewGeometry'); v=nn(nt,'MapRange'); v.inputs[3].default_value=.42; v.inputs[4].default_value=1.; nt.links.new(g.outputs['Random Per Island'],v.inputs[0]); nz=noise(nt,tc(nt),1.7,2); q=nn(nt,'Math',operation='MULTIPLY_ADD'); nt.links.new(nz,q.inputs[0]); q.inputs[1].default_value=1.1; q.inputs[2].default_value=.42; w=nn(nt,'Math',operation='MULTIPLY'); nt.links.new(v.outputs[0],w.inputs[0]); nt.links.new(q.outputs[0],w.inputs[1]); s=nn(nt,'Math',operation='MULTIPLY'); nt.links.new(w.outputs[0],s.inputs[0]); s.inputs[1].default_value=0; lp=nn(nt,'LightPath'); see=nn(nt,'MapRange'); see.inputs[3].default_value=11.; see.inputs[4].default_value=1.; nt.links.new(lp.outputs['Is Camera Ray'],see.inputs[0]); s2=nn(nt,'Math',operation='MULTIPLY'); nt.links.new(s.outputs[0],s2.inputs[0]); nt.links.new(see.outputs[0],s2.inputs[1]); nt.links.new(s2.outputs[0],b.inputs['Emission Strength']); PN.append((int(k[4:]),b.inputs['Emission Color'],s.inputs[1]))
    return m
MT={}
def mt_of(k):
    k=k.split('.')[0]; k='ground' if k=='ground2' else k
    if k not in MT:
        if k.startswith('pane') or k in('dark','lampglass'): MT[k]=paneMat(k)
        elif k in MB: MT[k]=mat(k,(.5,.5,.5),.75,MB[k])
        elif k in CO: MT[k]=mat(k,CO[k],.35 if k in('carw','cargrey','carred','cardark','gold','iron') else .75)
        else: print('NOMAT',k); MT[k]=mat(k,(.5,0,.5))
        lift(MT[k].node_tree,MT[k].node_tree.nodes['Principled BSDF'])
    return MT[k]
MT['lake']=mat('lake',(.01,.013,.018),.08)
for o in col.objects:
    if o.type=='MESH' and not o.show_instancer_for_render==False: o.data.materials.clear(); o.data.materials.append(mt_of(o.get('m') or o.name))
# lamps and the soft light on the church
def lamp(kind,loc,g,e,**k):
    d=bpy.data.lights.new('l',kind); d.energy=0; o=bpy.data.objects.new('l',d); o.location=loc; col.objects.link(o)
    for a,v in k.items(): setattr(d,a,v)
    LG_.append((g,d,e)); return o
for p in LAMPS: lamp('POINT',p,4,260,shadow_soft_size=.16)
aim=lambda o,t:setattr(o,'rotation_euler',(V3(t)-o.location).to_track_quat('-Z','Y').to_euler())
o=lamp('SPOT',tw.p(-3,-17,.6),1,9000,shadow_soft_size=.5,spot_size=math.radians(38),spot_blend=1.); aim(o,tw.p(2,0,20)); o=lamp('SPOT',tw.p(-19,3,3),1,7000,shadow_soft_size=.5,spot_size=math.radians(36),spot_blend=1.); aim(o,tw.p(0,3,22))
if 'lampglass' in objs: objs['lampglass'].visible_shadow=False
# sky
wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; nt=wd.node_tree; bg=nt.nodes['Background']; t=nn(nt,'TexCoord'); x=nn(nt,'SeparateXYZ'); nt.links.new(t.outputs['Generated'],x.inputs[0]); r=ramp(nt,x.outputs[2],[(0.,(.30,.38,.52)),(.25,(.46,.56,.74)),(1,(.74,.85,1.))]); nt.links.new(r.outputs[0],bg.inputs[0])
sd=bpy.data.lights.new('sun','SUN'); sd.angle=math.radians(38); sd.color=(.86,.93,1.); so=bpy.data.objects.new('sun',sd); col.objects.link(so); so.rotation_euler=(math.radians(52),0,math.radians(-38))
cd=bpy.data.cameras.new('c'); cam=bpy.data.objects.new('c',cd); col.objects.link(cam); sc.camera=cam; cd.sensor_width=36; cd.lens=40; cd.clip_end=9000; cd.clip_start=.5; cam.rotation_euler=(math.pi/2,0,0)
sc.render.engine='CYCLES'; cy=sc.cycles; pf=bpy.context.preferences.addons['cycles'].preferences; pf.compute_device_type='METAL'; pf.get_devices()
for d in pf.devices: d.use=d.type=='METAL'
cy.device='GPU'; cy.max_bounces=5; cy.diffuse_bounces=3; cy.glossy_bounces=2; cy.transparent_max_bounces=4; cy.caustics_reflective=cy.caustics_refractive=False; cy.use_adaptive_sampling=True; cy.adaptive_threshold=.02; cy.use_denoising=True; cy.denoiser='OPENIMAGEDENOISE'; cy.denoising_use_gpu=True; cy.sample_clamp_indirect=4
sc.render.use_persistent_data=True; sc.view_settings.view_transform='Standard'; sc.render.film_transparent=arg.get('boat')=='only'
dm=bpy.data.materials.new('depth'); dm.use_nodes=True; nt=dm.node_tree; [nt.nodes.remove(n) for n in list(nt.nodes) if n.type!='OUTPUT_MATERIAL']; em=nn(nt,'Emission'); nt.links.new(em.outputs[0],nt.nodes[0].inputs[0]); c_=nn(nt,'CameraData'); dv=nn(nt,'Math',operation='DIVIDE'); dv.inputs[0].default_value=46; nt.links.new(c_.outputs['View Z Depth'],dv.inputs[1]); g=nn(nt,'NewGeometry'); x=nn(nt,'SeparateXYZ'); nt.links.new(g.outputs['Position'],x.inputs[0]); ab=nn(nt,'Math',operation='ABSOLUTE'); nt.links.new(x.outputs[2],ab.inputs[0]); lt=nn(nt,'Math',operation='LESS_THAN'); nt.links.new(ab.outputs[0],lt.inputs[0]); lt.inputs[1].default_value=.004; hg=nn(nt,'Math',operation='DIVIDE'); nt.links.new(x.outputs[2],hg.inputs[0]); hg.inputs[1].default_value=1500; cc=nn(nt,'CombineColor'); nt.links.new(dv.outputs[0],cc.inputs[0]); nt.links.new(lt.outputs[0],cc.inputs[1]); nt.links.new(hg.outputs[0],cc.inputs[2]); nt.links.new(cc.outputs[0],em.inputs[0])
RW0=int(arg.get('w','960')); SPP=int(arg.get('spp','48')); OUT=arg['out']; os.makedirs(OUT,exist_ok=True)
import json; json.dump({'lamps':[tuple(p) for p in LAMPS],'fir':(X(.4635,128),128.,gz(.4635,128),13.2),'wins':WINS},open(OUT+'/scene.json','w'))
def job(n):
    mir=n[0]=='m' and n!='map'; k=n[1:] if mir else n; lit=int(k[1]) if k[0]=='l' else -1; mapj=k=='map'
    for s in SW: s.default_value=1 if lit>=0 else 0
    chan=lambda g:tuple(1. if (g%3)==c else 0. for c in range(3))
    for g,ec,st in PN: on=lit>=0 and g//3==lit; ec.default_value=(*chan(g),1); st.default_value=(3. if g==4 and ec.node.outputs[0].is_linked and st.node.type=='VALUE' else 1.15) if on else 0
    for g,d,e in LG_: on=lit>=0 and g//3==lit; d.energy=e if on else 0; d.color=chan(g)
    bg.inputs[1].default_value=.85 if lit<0 and not mapj else 0.; sd.energy=1.0 if lit<0 and not mapj else 0.
    bpy.context.view_layer.material_override=dm if mapj else None; lk.hide_render=mir; cy.use_denoising=not mapj; sc.render.filter_size=1.5
    cy.samples=4 if mapj else SPP*(3 if lit>=0 else 1)//(2 if mir else 1); cy.use_adaptive_sampling=not mapj
    RW=RW0 if n in('base','map') else RW0//2 if mir else int(RW0*.7)//2*2; sc.render.resolution_x=RW; sc.render.resolution_percentage=100
    if mir: cam.location=(0,0,-C); e=(1-HOR)*H; sc.render.resolution_y=round(RW*e/W); cd.shift_y=e/2/W
    else: cam.location=(0,0,C); sc.render.resolution_y=round(RW*H/W); cd.shift_y=(HOR-.5)*H/W
    if 'mbx' in arg and mir: arg['bx']=arg['mbx']
    if 'bx' in arg: q_=list(map(float,arg['bx'].split(','))); sc.render.use_border=sc.render.use_crop_to_border=True; sc.render.border_min_x,sc.render.border_max_x=q_[0],q_[2]; sc.render.border_min_y,sc.render.border_max_y=1-q_[3],1-q_[1]
    im=sc.render.image_settings; im.file_format='OPEN_EXR'; im.color_depth='16'; im.color_mode='RGBA' if arg.get('boat')=='only' else 'RGB'; sc.render.filepath=OUT+'/'+n+'.exr'; bpy.ops.render.render(write_still=True); say('rendered',n)
for n in arg.get('jobs','base').split(','): job(n)
