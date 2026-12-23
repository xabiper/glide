# EXR passes -> small JPGs for Glide. Dark values are stored as roots, so shadows keep their detail.
import bpy,sys,os,numpy as np
q,m,o=sys.argv[-3:]; os.makedirs(o,exist_ok=True)
def rd(f):
    im=bpy.data.images.load(f); a=np.empty(im.size[0]*im.size[1]*4,np.float32); im.pixels.foreach_get(a); return a.reshape(im.size[1],im.size[0],4)
def lum(a): return a[...,:3]@np.array([.3,.5,.2],np.float32)
def enc(v,top): return np.clip(v/top,0,1)**.5
def wr(n,*c,q=90):
    h,w=c[0].shape; a=np.ones((h,w,4),np.float32)
    for i,x in enumerate(c): a[...,i]=x
    im=bpy.data.images.new(n,w,h); im.colorspace_settings.name='Non-Color'; im.pixels.foreach_set(a.ravel()); bpy.context.scene.view_settings.view_transform='Raw'; bpy.context.scene.render.image_settings.file_format='JPEG'; bpy.context.scene.render.image_settings.quality=q; im.save_render(os.path.join(o,n+'.jpg')); print('OUT',n,w,h,os.path.getsize(os.path.join(o,n+'.jpg'))//1000,'kB')
s=rd(q+'/sky.exr'); al=s[...,3]; un=1  # stays multiplied by its own alpha
wr('xp12-sky',*[enc(s[...,i],.35) for i in range(3)],q=91)
L=[lum(rd(q+'/lamp%02d.exr'%i)) for i in range(12)]
soft=lambda v: v/(1+v*.35)   # the brightest glints roll off instead of clipping
for k in range(4): wr('xp12-l%d'%k,*[enc(soft(L[k*3+i]),2.2) for i in range(3)],q=88)
wr('xp12-own',enc(lum(rd(q+'/own.exr')),1.7),enc(soft(lum(rd(q+'/fire.exr'))),2.4),al,q=91)
ms=rd(m+'/sky.exr'); wr('xp12-mir',enc(lum(ms)*1.0+.25*sum(lum(rd(m+'/lamp%02d.exr'%i)) for i in range(4)).clip(0,2)*.5,.7),enc(lum(rd(m+'/own.exr')),1.7),ms[...,3],q=86)
