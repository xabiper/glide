# Renders the car once per light: sky, twelve moments of the street lamps going by, its own lights, the flames; then the same car upside down for the wet road.
import os; HERE=os.path.dirname(os.path.abspath(__file__)); exec(open(os.path.join(HERE,'scene.py')).read())
import numpy as np
OUT=A['out']; os.makedirs(OUT,exist_ok=True); JOBS=A.get('jobs','sky,lamps,own,fire').split(','); MIR=A.get('mir')=='1'
# the camera looks exactly down the road; the picture is a window x0..x1, y0..y1 on a plane one metre away
X0,X1,Y0,Y1=-.60,-.08,(-.38 if MIR else -.19),(-.09 if MIR else .03)
cam.rotation_euler=(math.pi/2,0,math.pi); w=X1-X0; cam.data.lens=36/w; cam.data.shift_x=(X0+X1)/2/w; cam.data.shift_y=(Y0+Y1)/2/w
S.render.resolution_x=W; S.render.resolution_y=round(W*(Y1-Y0)/w); S.render.film_transparent=True
S.render.image_settings.file_format='OPEN_EXR'; S.render.image_settings.color_mode='RGBA'; S.render.image_settings.color_depth='16'
for m in D.materials: # smoked glass, so the engine is a hint and not a lamp
    n=m.name.lower()
    if m.node_tree and P(m) and ('glass' in n or 'glazing' in n or 'polycarbonate' in n) and 'fibre' not in n and 'fiber' not in n:
        b=P(m)
        for l in list(b.inputs['Base Color'].links): m.node_tree.links.remove(l)
        b.inputs['Base Color'].default_value=(.05,.06,.075,1); b.inputs['Roughness'].default_value=.02
# wheels: everything that turns, blurred
for tag,(sx,sy) in dict(FL=(1,-1),FR=(-1,-1),RL=(1,1),RR=(-1,1)).items():
    c=next(o for o in D.objects if o.name.startswith('Corner '+tag)); piv=c.matrix_world.translation.copy()
    e=D.objects.new('spin'+tag,None); S.collection.objects.link(e); e.location=piv; bpy.context.view_layer.update()
    turn=[]
    def find(o):
        for k in o.children:
            n=k.name.lower()
            if n.startswith(('wheel assembly','carbon-ceramic disc','disc bell','wheel hub')): turn.append(k)
            else: find(k)
    find(c)
    for k in turn: mw=k.matrix_world.copy(); k.parent=e; k.matrix_parent_inverse=e.matrix_world.inverted(); k.matrix_world=mw
    e.rotation_euler=(-1.3,0,0); e.keyframe_insert('rotation_euler',frame=0); e.rotation_euler=(1.3,0,0); e.keyframe_insert('rotation_euler',frame=2)
    def steps(o):
        if o.type=='MESH': o.cycles.use_motion_blur=True; o.cycles.motion_steps=6
        for k in o.children: steps(k)
    steps(e); say('spin',tag,len(turn))
S.frame_set(1); S.render.use_motion_blur=True; S.render.motion_blur_shutter=.95
me=D.meshes.new('road'); me.from_pydata([(-60,-300,0),(60,-300,0),(60,60,0),(-60,60,0)],[],[(0,1,2,3)]); road=D.objects.new('road',me); S.collection.objects.link(road); m=D.materials.new('road'); m.use_nodes=True; P(m).inputs['Base Color'].default_value=(.02,.021,.024,1); P(m).inputs['Roughness'].default_value=.25; me.materials.append(m); road.visible_camera=False
if MIR:
    root.scale.z*=-1; root.location.z*=-1; road.hide_render=True
Z=-1 if MIR else 1
lamps=[]
def lamp(x,y,z,sx,sy,en,col=(1,1,1),aim=None):
    l=D.lights.new('l','AREA'); l.shape='RECTANGLE'; l.size=sx; l.size_y=sy; l.energy=en; l.color=col; o=D.objects.new('l',l); o.location=(x,y,z*Z); o.visible_camera=False
    d=Vector(aim)-Vector((x,y,z)) if aim else Vector((0,0,-1)); d.z*=Z; o.rotation_euler=d.to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(o); lamps.append(o); return o
def clear():
    for o in lamps: D.objects.remove(o)
    lamps.clear()
def shot(n): S.render.filepath=os.path.join(OUT,n+'.exr'); bpy.ops.render.render(write_still=True); say('rendered',n)
BG.inputs[0].default_value=(1,1,1,1); BG.inputs[1].default_value=0
if 'sky' in JOBS: # cloudy night: brighter towards the city ahead, a soft strip overhead to draw the shape
    nt=wd.node_tree; tc=nt.nodes.new('ShaderNodeTexCoord'); sp=nt.nodes.new('ShaderNodeSeparateXYZ'); r=nt.nodes.new('ShaderNodeValToRGB'); mr=nt.nodes.new('ShaderNodeMapRange'); nt.links.new(tc.outputs['Generated'],sp.inputs[0])
    if MIR: mt=nt.nodes.new('ShaderNodeMath'); mt.operation='MULTIPLY'; mt.inputs[1].default_value=-1; nt.links.new(sp.outputs['Z'],mt.inputs[0]); nt.links.new(mt.outputs[0],mr.inputs['Value'])
    else: nt.links.new(sp.outputs['Z'],mr.inputs['Value'])
    mr.inputs['From Min'].default_value=-.05; nt.links.new(mr.outputs[0],r.inputs[0]); k=nt.nodes.new('ShaderNodeBackground')
    e=r.color_ramp.elements; e[0].position=0; e[0].color=(.05,.06,.08,1); e[1].position=1; e[1].color=(.30,.42,.66,1); q=e.new(.08); q.color=(.62,.55,.60,1); q=e.new(.3); q.color=(.16,.21,.34,1)
    nt.links.new(r.outputs[0],BG.inputs[0]); BG.inputs[1].default_value=.55
    lamp(-3.4,3.5,4.6,1.6,9,150,(.62,.78,1),(0,0,.5)); lamp(3.5,2,5,1.2,9,60,(.6,.75,1),(0,0,.5))
    shot('sky'); clear(); nt.links.remove(BG.inputs[0].links[0]); BG.inputs[1].default_value=0
if 'lamps' in JOBS:
    N=int(A.get('n',12)); GAP=40.
    for i in range(N) if not A.get('only') else [int(A['only'])]:
        for k in range(-4,3):
            y=(k+i/N)*GAP
            if y>70: continue
            lamp(6.5-1.6,y,9,.5,4.5,3600); lamp(-8.5+1.6,y,9,.5,4.5,3600)
        shot('lamp%02d'%i); clear()
if 'own' in JOBS:
    for n in RED: setm(n,emit=(1,1,1),es=1.6)
    for n in WHITE: setm(n,emit=(1,1,1),es=6)
    shot('own')
    for n in RED+WHITE: setm(n,emit=(1,1,1),es=0)
if 'fire' in JOBS:
    for sx in (-1,1):
        l=D.lights.new('f','POINT'); l.energy=26; l.shadow_soft_size=.11; o=D.objects.new('f',l); o.location=(sx*.61,2.86,.285*Z); o.visible_camera=False; S.collection.objects.link(o); lamps.append(o)
        l=D.lights.new('f','POINT'); l.energy=5; l.shadow_soft_size=.05; o=D.objects.new('f',l); o.location=(sx*.605,2.45,.285*Z); o.visible_camera=False; S.collection.objects.link(o); lamps.append(o)
    shot('fire'); clear()
