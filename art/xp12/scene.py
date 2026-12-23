# The XP12 on a wet highway at night. Every light is rendered on its own, so Glide can mix them live.
import bpy,sys,math,os,time
from mathutils import Vector,Matrix
HERE=os.path.dirname(os.path.abspath(__file__))
A=dict(a.split('=',1) for a in sys.argv[sys.argv.index('--')+1:]) if '--' in sys.argv else {}
bpy.ops.wm.open_mainfile(filepath=os.path.join(HERE,'car.blend'))
D=bpy.data; S=bpy.context.scene; T0=time.time()
def say(*a): print('..',round(time.time()-T0,1),*a,flush=True)
# ---- paint: black, with some blue-grey flake in it so it never turns into a hole
def P(m): return m.node_tree.nodes.get('Principled BSDF')
def setm(n,col=None,metal=None,rough=None,coat=None,emit=None,es=0):
    for m in D.materials:
        if m.name.split('.0')[0]==n and m.node_tree and P(m):
            b=P(m)
            for i,v in (('Base Color',col and (*col,1)),('Metallic',metal),('Roughness',rough),('Coat Weight',coat),('Emission Color',emit and (*emit,1))):
                if v is not None:
                    for l in list(b.inputs[i].links): m.node_tree.links.remove(l)
                    b.inputs[i].default_value=v
            if coat: b.inputs['Coat Roughness'].default_value=.03
            if emit: b.inputs['Emission Strength'].default_value=es
setm('Body paint',(.030,.034,.042),.55,.30,1.)
for m in D.materials:
    if m.node_tree and P(m): P(m).inputs['Emission Strength'].default_value=0.
RED=['Tail light guide (red LED)','Stop / tail light guide (red LED)','Rear fog light guide (red LED)','Rear side marker (red LED)','Tail-lamp lens (red PMMA)']
WHITE=['Light ring (PMMA): DRL / position lamp','White LED (low beam)']
root=D.objects['XP12']
C=dict(x=float(A.get('cx',-2.1)),y=float(A.get('cy',7.6)),z=float(A.get('cz',1.0)),tx=float(A.get('tx',-.2)),ty=float(A.get('ty',-30)),tz=float(A.get('tz',.9)),lens=float(A.get('lens',32)),sy=float(A.get('sy',0)))
cam=D.objects.new('cam',D.cameras.new('cam')); S.collection.objects.link(cam); S.camera=cam
cam.location=(C['x'],C['y'],C['z']); cam.rotation_euler=(Vector((C['tx'],C['ty'],C['tz']))-cam.location).to_track_quat('-Z','Y').to_euler(); cam.data.lens=C['lens']; cam.data.sensor_width=36; cam.data.shift_y=C['sy']; cam.data.clip_end=3000
S.render.engine='CYCLES'; pr=bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type='METAL'; pr.get_devices()
for d in pr.devices: d.use=d.type=='METAL'
S.cycles.device='GPU'; S.cycles.samples=int(A.get('spp',48)); S.cycles.use_denoising=True; S.cycles.max_bounces=8; S.cycles.transparent_max_bounces=16; S.cycles.sample_clamp_indirect=6
W=int(A.get('w',1200)); S.render.resolution_x=W; S.render.resolution_y=int(W*float(A.get('ar',.625))); S.view_settings.view_transform='Standard'
wd=D.worlds.new('night'); S.world=wd; wd.use_nodes=True; BG=wd.node_tree.nodes['Background']
