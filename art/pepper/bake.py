# turns the renders into the few files Glide needs  (blender -b --factory-startup -P bake.py -- renders branch flower petals-folder out)
import bpy,sys,os,json,numpy as np
D,BR,FL,PT,O=sys.argv[sys.argv.index('--')+1:]; os.makedirs(O,exist_ok=True); sc=bpy.context.scene; sc.view_settings.view_transform='Raw'; sc.display_settings.display_device='sRGB'
def rd(p):
    i=bpy.data.images.load(p); i.colorspace_settings.name='Non-Color'; i.alpha_mode='STRAIGHT'; w,h=i.size; x=np.empty(w*h*4,np.float32); i.pixels.foreach_get(x); return x.reshape(h,w,4)[::-1].copy() # top row first
def small(x,w,h=None):
    h=h or round(x.shape[0]*w/x.shape[1]); q=x.copy(); q[...,:3]*=q[...,3:]; i=bpy.data.images.new('s',x.shape[1],x.shape[0],alpha=True,float_buffer=True); i.colorspace_settings.name='Non-Color'; i.alpha_mode='CHANNEL_PACKED'; i.pixels.foreach_set(q.ravel()); i.scale(w,h); y=np.empty(w*h*4,np.float32); i.pixels.foreach_get(y); y=y.reshape(h,w,4); y[...,:3]/=np.maximum(y[...,3:],1e-4); return np.clip(y,0,1)
def wr(x,n,q,fmt='JPEG'):
    x=np.clip(x,0,1)[::-1]; h,w=x.shape[:2]; a=np.ones((h,w,4),np.float32); a[...,:x.shape[2]]=x; i=bpy.data.images.new(n,w,h,alpha=True); i.colorspace_settings.name='Non-Color'; i.alpha_mode='STRAIGHT' if fmt=='WEBP' else 'NONE'; i.pixels.foreach_set(a.ravel()); s=sc.render.image_settings; s.file_format=fmt; s.quality=q; s.color_mode='RGBA' if fmt=='WEBP' else 'RGB'; p=O+'/'+n+('.webp' if fmt=='WEBP' else '.jpg'); i.save_render(p,scene=sc); print('OUT',n,w,h,os.path.getsize(p)//1024,'KB')
if D!='-':
    b,l,t,s,la,sw=[rd(D+'/p_%s.png'%n) for n in ('base','lit','tree','solid','lamp','swing')]; J=json.load(open(D+'/p.json')); H,W=b.shape[:2]
    wr(small(b,2560)[...,:3],'pepper',90); d=np.clip(l-b,0,1); d[...,3]=1; wr(small(d,1280)[...,:3],'pepper-lit',90)
    # red: the tree, more the farther out; green: everything that is not water; blue: everything that is not sky
    tr=t[...,3]; so=np.maximum(s[...,3],0); m=np.stack([tr,so,so,np.ones_like(tr)],-1); hz=J['horizon']; Y=(np.arange(H)+.5)/H; wa=(Y>hz)[:,None]*np.ones((1,W)); m[...,2]=np.maximum(m[...,2],wa)
    # the hills: where the picture without tree is not sky is unknown, so read them from the picture itself: near the horizon and darker than the glow
    lum=b[...,:3].mean(-1); band=((Y>hz-.10)&(Y<=hz))[:,None]; ref=np.array([np.percentile(lum[int((hz-.15)*H):int((hz-.12)*H),x][tr[int((hz-.15)*H):int((hz-.12)*H),x]<.1] if (tr[int((hz-.15)*H):int((hz-.12)*H),x]<.1).any() else [.2],50) for x in range(W)]); hill=band&(lum<ref[None]*.86); m[...,2]=np.maximum(m[...,2],hill)
    wr(small(m,1280)[...,:3],'pepper-map',93)
    # every hanging thing is cut out by itself: what is connected to it, inside its own box
    def cut(im,x0,x1,y0,y1,seed):
        x0,x1,y0,y1=max(0,int(x0*W)),min(W,int(x1*W)),max(0,int(y0*H)),min(H,int(y1*H)); c=im[y0:y1,x0:x1].copy(); al=c[...,3]>.012; m=np.zeros_like(al); sy,sx=int(seed[1]*H)-y0,int(seed[0]*W)-x0; m[max(0,sy-10):sy+10,max(0,sx-int(seed[2]*W)):sx+int(seed[2]*W)]=True; m&=al; n=0
        while m.sum()!=n:
            n=m.sum();
            for _ in range(6): g=m.copy(); g[1:]|=m[:-1]; g[:-1]|=m[1:]; g[:,1:]|=m[:,:-1]; g[:,:-1]|=m[:,1:]; m=g&al
        c[~m]=0; ys,xs=np.where(m); a,e,u,v=max(0,xs.min()-4),xs.max()+5,max(0,ys.min()-4),ys.max()+5; return c[u:v,a:e],x0+a,y0+u,m[u:v,a:e]
    items=[]
    for px,py,cx,cy in J['lamps']: c,x,y,m=cut(la,min(px,cx)-.045,max(px,cx)+.045,py-.002,cy+.035,(cx,cy-.03,.02)); wd=m.sum(1); body=np.where(wd>W*.008)[0]; items.append((c,x,y,(y+body[0])/H))
    px,py,cx,cy=J['swing']; c,x,y,m=cut(sw,px-.05,px+.06,py-.002,cy+.03,(cx,cy,.03)); items.append((c,x,y,cy-.03))
    AW=sum(c.shape[1]+8 for c,*_ in items); AH=max(c.shape[0] for c,*_ in items)+8; at=np.zeros((AH,AW,4),np.float32); q=4; boxes=[]; crops=[]
    for c,x,y,cap in items: h,w=c.shape[:2]; at[4:4+h,q:q+w]=c; boxes.append([x/W,y/H,w/W,h/H,cap]); crops.append([(x-q)/W,(y-4)/H,AW/W,AH/H]); q+=w+8
    wr(small(at,round(AW*2560/W)),'pepper-hang',90,'WEBP'); R=lambda z:[R(q) for q in z] if isinstance(z,(list,tuple)) else round(float(z),4)
    print('PEP',json.dumps(dict(lamps=R(J['lamps']),swing=R(J['swing']),horizon=R(J['horizon']),moon=R(J['moon']),box=R(boxes),crop=R(crops))))
if BR!='-':
    b=rd(BR); wr(small(b,960),'pepper-sprig',88,'WEBP'); wr(small(rd(FL),128),'pepper-flower',90,'WEBP')
    s=np.zeros((800,1200,4),np.float32)
    for i in range(24): p=rd(PT+'/p%02d.webp'%i); s[i//6*200:i//6*200+200,i%6*200:i%6*200+200]=p
    wr(small(s,960,640),'pepper-petals',90,'WEBP')
