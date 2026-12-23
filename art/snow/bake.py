# turns the renders into the few files Glide needs  (blender -b -P bake.py -- indir outdir)
import bpy,sys,os,json,numpy as np
D,O=sys.argv[sys.argv.index('--')+1:]; os.makedirs(O,exist_ok=True); sc=bpy.context.scene; sc.view_settings.view_transform='Raw'
def rd(n):
    i=bpy.data.images.load(D+'/'+n+'.exr'); i.colorspace_settings.name='Non-Color'; w,h=i.size; x=np.empty(w*h*4,np.float32); i.pixels.foreach_get(x); return x.reshape(h,w,4)[...,:3]
def small(x,w):
    h=round(x.shape[0]*w/x.shape[1]); i=bpy.data.images.new('s',x.shape[1],x.shape[0],float_buffer=True); i.colorspace_settings.name='Non-Color'; q=np.ones((*x.shape[:2],4),np.float32); q[...,:3]=x; i.pixels.foreach_set(q.ravel()); i.scale(w,h); y=np.empty(w*h*4,np.float32); i.pixels.foreach_get(y); return y.reshape(h,w,4)[...,:3]
def wr(x,n,q,bw):
    h,w=x.shape[:2]; i=bpy.data.images.new(n,w,h); i.colorspace_settings.name='Non-Color'; a=np.ones((h,w,4),np.float32); a[...,:3]=x if x.ndim==3 else x[...,None]; i.pixels.foreach_set(np.clip(a,0,1).ravel()); s=sc.render.image_settings; s.file_format='JPEG'; s.quality=q; s.color_mode='BW' if bw else 'RGB'; i.save_render(O+'/'+n+'.jpg',scene=sc); print('OUT',n,w,h,os.path.getsize(O+'/'+n+'.jpg'))
def stack(*t): return np.concatenate(t[::-1],0) # first tile ends up on top
g=lambda x:np.clip(x,0,None)**(1/2.2)
b=rd('base'); print('OUT base max',np.percentile(b,99.9)); wr(g(b/1.15),'snow',90,0)
m=rd('map'); m=small(m,1440); wr(stack(np.sqrt(np.clip(m[...,0],0,1)),np.clip(m[...,1],0,1),np.clip(m[...,2],0,1)),'snow-map',94,1)
for k in range(3): l=rd('l%d'%k); print('OUT l',k,[round(float(np.percentile(l[...,c],99.95)),2) for c in range(3)]); wr(stack(*[g(l[...,c]/1.6) for c in range(3)]),'snow-l%d'%k,88,1)
wr(g(rd('mbase')/1.15),'snow-mir',88,0); L=[rd('ml%d'%k) for k in range(3)]; wr(stack(*[g(L[k][...,c]/1.6) for k in range(3) for c in range(3)]),'snow-mirl',88,1)
