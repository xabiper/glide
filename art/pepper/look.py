# ---- camera, light, what to render
cd=bpy.data.cameras.new('c'); cd.lens=g('lens',26.); co=bpy.data.objects.new('c',cd); S.collection.objects.link(co); S.camera=co; co.location=(g('cx',0.),g('cy',-15.2),g('cz',1.75)); to=Vector((g('ax',-2.2),0,g('az',3.35))); co.rotation_euler=(to-co.location).to_track_quat('-Z','Y').to_euler(); cd.clip_end=3000
from bpy_extras.object_utils import world_to_camera_view as W2
bpy.context.view_layer.update(); S.render.resolution_x=g('w',2560); S.render.resolution_y=int(g('w',2560)*9/16)
P2=lambda p:(lambda q:(q.x,1-q.y))(W2(S,co,p))
# lanterns where the branches are, spread over the picture and out of its middle
random.shuffle(HANG); got=[]; TP=np.array([p for p,_,_ in TW]); cp=np.array(co.location); 
def free(c,rad): # nothing of the tree around it, nor between it and the camera
    c=np.array(c); d=np.linalg.norm(TP-c,axis=1); 
    if (d<rad).any(): return False
    v=c-cp; L=np.linalg.norm(v); v/=L; q=TP-cp; k=q@v; side=np.linalg.norm(q-k[:,None]*v,axis=1); return not ((k>1)&(k<L)&(side<rad*.8)).any()
for p,r in HANG:
    for drop in (.45,.8,1.2,1.7):
        s=U(.62,.86); c=p-Vector((0,0,drop+.55*s)); q=P2(c)
        if not(.40<q[0]<.985 and .06<q[1]<.66) or (q[0]<.61 and q[1]>.30) or c.z<1.7: continue
        if any(math.hypot((q[0]-x)*1.78,q[1]-y)<.15 for x,y in got) or not free(c,g('gap',.40)): continue
        got.append(q); lantern(p,r,drop,s,U(-.5,.5)+(math.pi if random.random()<.5 else 0)); break
    if len(got)>=g('lamps',9): break
# the swing
bx=g('swx',3.0); cand=sorted([(abs(p.x-bx)+abs(p.y+.3)*.7+abs(p.z-3.9)*.5,p) for p,_ in HANG],key=lambda x:x[0])[0][1]; SW=Vector((cand.x,cand.y,cand.z)); wood=mat('wood',(.16,.085,.05),.7); h0=hill(SW.x,SW.y); seat=max(h0,0)+.62
for sx in (-.27,.27): tube([Vector((SW.x+sx,SW.y,SW.z)),Vector((SW.x+sx,SW.y,seat))],[.011,.011],rope,'swing',6)
mesh('seat',[(SW.x+a,SW.y+b,seat+c) for a in(-.34,.34) for b in(-.12,.12) for c in(-.022,.022)],[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(1,5,7,3),(0,2,6,4)],wood,'swing',False); say('swing',tuple(round(x,2) for x in SW),P2(SW))
say('lanterns',[(round(a,2),round(b,2)) for a,b in got])
su=bpy.data.lights.new('moonlight','SUN'); su.energy=g('moon',2.6); su.color=(.74,.80,1); su.angle=.012; so=bpy.data.objects.new('moonlight',su); so.rotation_euler=(Vector((.62,.95,-.95)) if g('front',1) else -M.normalized()).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(so)
rm=bpy.data.lights.new('rim','SUN'); rm.energy=g('rim',2.2); rm.color=(1,.72,.86); rm.angle=.05; ro=bpy.data.objects.new('rim',rm); ro.rotation_euler=Vector((.28,-.92,-.42)).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(ro)
S.render.engine='CYCLES'; pr=bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type='METAL'; pr.get_devices(); [setattr(d,'use',d.type=='METAL') for d in pr.devices]; S.cycles.device='GPU'; S.cycles.samples=g('spp',64); S.cycles.use_denoising=True; S.cycles.denoiser='OPENIMAGEDENOISE'; S.cycles.max_bounces=7; S.cycles.transparent_max_bounces=8; S.cycles.sample_clamp_indirect=6
S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'; S.view_settings.exposure=g('ev',.6); S.render.image_settings.file_format='PNG'
if g('only',0):
    for k in ('land','tree','bloom','proto'): C_[k].hide_render=True
    q=got[0]; S.render.use_border=True; S.render.use_crop_to_border=True; S.render.border_min_x,S.render.border_max_x,S.render.border_min_y,S.render.border_max_y=q[0]-.05,q[0]+.05,1-q[1]-.10,1-q[1]+.09
PASS=A.get('pass','')
import json
def hide(ks,v=True):
    for k in ks: C_[k].hide_render=v
if PASS:
    json.dump({'lamps':[[*P2(a),*P2(b)] for a,b in INFO],'swing':[*P2(SW),*P2(Vector((SW.x,SW.y,seat)))],'horizon':P2(Vector((0,800,0)))[1],'moon':[*P2(M),abs(P2(M+Vector((g('mr',27.),0,0)))[0]-P2(M)[0])]},open(A['out']+'.json','w'))
lampobs=[o for o in C_['lamps'].objects]
for ps in filter(None,PASS.split(',')):
    hide(['land','tree','bloom','lamps','swing'],False); S.render.film_transparent=False; S.cycles.samples=g('spp',48); S.render.image_settings.color_mode='RGB'; S.cycles.use_denoising=True
    for o in lampobs: o.visible_camera=False; o.hide_render=False
    for o in C_['swing'].objects: o.visible_camera=False
    if ps=='base': hide(['lamps'])
    if ps in('lamp','swing','tree','solid'):
        S.render.film_transparent=True; S.render.image_settings.color_mode='RGBA'
        if ps in('lamp','swing'): hide(['land','tree','bloom']); S.cycles.samples=96
        else: hide(['lamps','swing']); S.cycles.samples=12; S.cycles.use_denoising=False
        if ps=='tree': hide(['land'])
        for o in [*lampobs,*C_['swing'].objects]: o.visible_camera=o.type in('MESH','EMPTY','CURVE')
        if ps in('lamp','swing'): # each on its own, still lit by the others
            for o in (C_['swing'].objects if ps=='lamp' else lampobs): o.visible_camera=False
    if ps in('tree','solid','lamp','swing'): [setattr(o,'hide_render',o.name.startswith(('water','ridge'))) for o in C_['land'].objects]; mo.hide_render=True
    else: [setattr(o,'hide_render',False) for o in C_['land'].objects]; mo.hide_render=False
    S.render.filepath='%s_%s.png'%(A['out'],ps); say('render',ps); bpy.ops.render.render(write_still=True); say('rendered',ps)
if PASS: sys.exit()
S.render.filepath=A['out']; say('render'); bpy.ops.render.render(write_still=True); say('rendered')
