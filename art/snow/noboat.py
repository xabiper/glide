# puts the harbour without its boat into copies of the full pictures, and makes the boat and the people into grey tiles Glide can read
# (blender -b -P noboat.py -- full-dir crop-dir boat-dir life.exr outdir)
import bpy,sys,os,shutil,json,numpy as np
A=sys.argv[sys.argv.index('--')+1:]; F,C,Bo,Li,O=A; os.makedirs(O,exist_ok=True); sc=bpy.context.scene
def rd(p):
    i=bpy.data.images.load(p); i.colorspace_settings.name='Non-Color'; w,h=i.size; x=np.empty(w*h*4,np.float32); i.pixels.foreach_get(x); return x.reshape(h,w,4)
def we(x,p):
    h,w=x.shape[:2]; i=bpy.data.images.new(p,w,h,float_buffer=True,alpha=True); i.colorspace_settings.name='Non-Color'; i.pixels.foreach_set(x.ravel()); s=sc.render.image_settings; s.file_format='OPEN_EXR'; s.color_depth='16'; s.color_mode='RGB'; sc.view_settings.view_transform='Raw'; i.filepath_raw=p; i.file_format='OPEN_EXR'; i.save()
for n in('map','base','l0','l1','l2','mbase','ml0','ml1','ml2'):
    f=rd(F+'/'+n+'.exr'); c=rd(C+'/'+n+'.exr'); H,W=f.shape[:2]; h,w=c.shape[:2]; bx=(.285,.765,.465,.95) if n[0]!='m' or n=='map' else (.285,0,.465,.62)
    x0=round(bx[0]*W); y0=round((1-bx[3])*H); best=None
    for dx in range(-3,4): # find the exact pixel it belongs to
        for dy in range(-3,4):
            if n[0]=='l' and (dx,dy)!=(-1,-1) or n[0]=='m' and n!='map' and (dx,dy)!=(0,0): continue
            X,Y=x0+dx,y0+dy
            if X<0 or Y<0 or X+w>W or Y+h>H: continue
            e=np.abs(np.clip(f[Y:Y+h,X:X+w,:3],0,1)-np.clip(c[...,:3],0,1)); q=np.median(e[:,:max(8,w//12)])+np.mean(e[:,:max(8,w//12)]); 
            if best is None or q<best[0]: best=(q,X,Y)
    q,X,Y=best; r=lambda n_,k:np.minimum(1,np.minimum(np.arange(n_),np.arange(n_)[::-1])/k); k=12 if n!='map' else 1; wx=r(w,k); wy=np.minimum(1,np.arange(h)[::-1]/k); 
    if Y>0: wy=np.minimum(wy,np.arange(h)/k)
    m=(wy[:,None]*wx[None,:])[...,None]; f[Y:Y+h,X:X+w,:3]=f[Y:Y+h,X:X+w,:3]*(1-m)+c[...,:3]*m; print('PUT',n,(W,H),(w,h),(X-x0,Y-y0),round(float(q),5)); f[...,3]=1; we(f,O+'/'+n+'.exr')
shutil.copy(F+'/scene.json',O+'/scene.json')
# one grey sheet: people (red, green, blue, see-through), then the boat (light, see-through, windows). A photo file can't be see-through, so that part is a picture too.
sc.view_settings.view_transform='Raw'
def wr(x,n,q):
    h,w=x.shape[:2]; i=bpy.data.images.new(n,w,h); i.colorspace_settings.name='Non-Color'; a=np.ones((h,w,4),np.float32); a[...,:3]=x if x.ndim==3 else x[...,None]; i.pixels.foreach_set(np.clip(a,0,1).ravel()); s=sc.render.image_settings; s.file_format='JPEG'; s.quality=q; s.color_mode='RGB' if x.ndim==3 else 'BW'; i.save_render(O+'/'+n+'.jpg',scene=sc); print('OUT',n,w,h,os.path.getsize(O+'/'+n+'.jpg'))
g=lambda x:np.clip(x,0,None)**(1/2.2)
def spread(x): # colour carries on a little past the edge, so nothing gets a dark rim
    a=x[...,3:4]; c=np.where(a>.02,x[...,:3]/np.maximum(a,.02),0); m=(a>.35).astype(np.float32); c=np.where(m>0,c,0)
    for _ in range(10):
        s=np.zeros_like(c); k=np.zeros_like(m)
        for d in((0,1),(0,-1),(1,0),(-1,0)): s+=np.roll(c*m,d,(0,1)); k+=np.roll(m,d,(0,1))
        c=np.where(m>0,c,s/np.maximum(k,1)); m=np.maximum(m,(k>0).astype(np.float32))
    return c
def two(x): return np.concatenate((np.repeat(x[...,3:4],3,2),g(spread(x))),0) # colours on top, see-through part below
l=rd(Li); wr(two(l),'snow-life',93)
b=rd(Bo+'/base.exr'); h,w=b.shape[:2]; l2=rd(Bo+'/l2.exr'); i=bpy.data.images.new('q',l2.shape[1],l2.shape[0],float_buffer=True); i.colorspace_settings.name='Non-Color'; i.pixels.foreach_set(l2.ravel()); i.scale(w,h); q=np.empty(w*h*4,np.float32); i.pixels.foreach_get(q); q=q.reshape(h,w,4)
t=two(b); t[:h,:,1]=g(q[...,2]/1.6); t[:h,:,2]=0; wr(t,'snow-boat',93); ys,xs=np.where(b[...,3]>.1); print('BOAT box',xs.min()/w,xs.max()/w,1-ys.max()/h,1-ys.min()/h, 'light',q[...,:3].max((0,1)))
