# Reads the XP12 model once and keeps it as car.blend next to this file, and lists what is in it.
import bpy,sys,time,os
HERE=os.path.dirname(os.path.abspath(__file__))
t=time.time()
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=sys.argv[-1])
obs=[o for o in bpy.data.objects if o.type=='MESH']
print('LOADED',len(obs),sum(len(o.data.polygons) for o in obs),round(time.time()-t,1))
from mathutils import Vector
lo=Vector((1e9,)*3);hi=Vector((-1e9,)*3)
for o in obs:
    for c in o.bound_box:
        p=o.matrix_world@Vector(c); lo=Vector(map(min,lo,p)); hi=Vector(map(max,hi,p))
print('BOX',[round(v,2) for v in lo],[round(v,2) for v in hi])
import collections
use=collections.Counter()
for o in obs:
    for s in o.material_slots: use[s.material.name if s.material else '-']+=len(o.data.polygons)
for k,v in use.most_common(): 
    m=bpy.data.materials.get(k); b=m and m.node_tree and m.node_tree.nodes.get('Principled BSDF')
    print('MAT',k,v, [round(x,2) for x in b.inputs['Base Color'].default_value[:3]] if b else '', b and round(b.inputs['Metallic'].default_value,2), b and round(b.inputs['Roughness'].default_value,2), b and round(b.inputs['Alpha'].default_value,2))
def tree(o,d=0):
    if d<3: print('TREE','  '*d+o.name,len(o.children_recursive),o.hide_render,o.hide_get() if o.name in bpy.context.view_layer.objects else '')
    for c in sorted(o.children,key=lambda c:c.name):
        if d<2: tree(c,d+1)
for o in bpy.data.objects:
    if not o.parent: tree(o)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE,'car.blend'),compress=False)
