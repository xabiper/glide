import sys,os,time; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
T0=time.time(); say=lambda *a:print('..',round(time.time()-T0,1),*a,flush=True)
arg=dict(a.split('=') for a in sys.argv[sys.argv.index('--')+1:]) if '--' in sys.argv else {}
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc=bpy.context.scene; col=sc.collection
SH=[(.10,.8),(.158,.812),(.17,.822),(.21,.824),(.25,.834),(.285,.835),(.30,.846),(.36,.858),(.41,.862),(.43,.862),(.47,.858),(.52,.870),(.6,.876),(.65,.886),(.7,.902),(.75,.922),(.82,.937),(.87,.952),(.94,.985),(1.0,1.02),(1.2,1.1)]
shore=lambda u:7.5/((np.interp(u,[a for a,b in SH],[b for a,b in SH])-HOR)*H)
def ground(u,y):
    u=np.asarray(u,float); y=np.asarray(y,float); x=X(u,y)
    g=1.15+.16*fbm(x*.5,y*.5,3,3)+.12*fbm(x*1.7,y*1.7,2,9)
    g=g+np.clip((u-.79)/.2,0,1.6)*np.clip((y-128)/80,0,1)*36
    g=g+np.clip((u-.835)/.165,0,1.7)*np.clip((y-205)/115,0,1)*92+np.clip((u-.82)/.1,0,1)*np.clip((y-205)/60,0,1)*3*fbm(x*.08,y*.08,4,21)
    return g+np.clip((y-128)/60,0,1)*1.2
gz=lambda u,y:float(ground(u,y))
def at(u,y,yaw,z=None): return Fr((X(u,y),y,gz(u,y) if z is None else z),yaw)
def archwin(f,x,z,w,h,g,y=0,bars=True,lit=1.):
    n=9; p=[(x-w/2,z),(x+w/2,z)]+[(x+math.cos(a)*w/2,z+h-w/2+math.sin(a)*w/2) for a in[k/n*math.pi for k in range(n+1)]]
    M('pane%d'%g if lit>rnd.random() else 'dark').poly([f.p(a,y-.02,b) for a,b in p]); WINS.append((*f.p(x,y,z+h/2),w,h,g))
    q=p[1:]+p[:1]; 
    for a,b in zip(q[:-1],q[1:]): # stone rim
        cx,cz=x,z+h*.5; out=lambda k,e:(k[0]+(k[0]-cx)*e,k[1]+(k[1]-cz)*e*.6); A,B_,C_,D=a,b,out(b,.32),out(a,.32); M('stonelight').hexa([f.p(*A[:1],y-.02,A[1]),f.p(B_[0],y-.02,B_[1]),f.p(C_[0],y-.02,C_[1]),f.p(D[0],y-.02,D[1]),f.p(A[0],y-.14,A[1]),f.p(B_[0],y-.14,B_[1]),f.p(C_[0],y-.14,C_[1]),f.p(D[0],y-.14,D[1])])
    if bars: f.box('iron',x-.03,x+.03,y-.07,y-.03,z,z+h); [f.box('iron',x-w/2,x+w/2,y-.07,y-.03,z+h*k-.02,z+h*k+.02) for k in(.33,.66)]
    f.box('stonelight',x-w/2-.2,x+w/2+.2,y-.25,y,z-.18,z-.02); snow(f.p(x-w/2-.2,y-.25,z-.02),f.p(x+w/2+.2,y-.25,z-.02),f.p(x+w/2+.2,y,z-.02),f.p(x-w/2-.2,y,z-.02),.13,edge=(1,1,0,1),cell=.12)
def ledge(f,w,d,z,o=.22): # a snowy stone band around a tower
    f.box('stonelight',-o,w+o,-o,d+o,z,z+.22)
    for a,b,c,e in((-o,w+o,-o,0),): snow(f.p(a,c,z+.22),f.p(b,c,z+.22),f.p(b,e,z+.22),f.p(a,e,z+.22),.2,edge=(1,1,0,1),cell=.2)
    l=f.sub(0,d,0,-90); snow(l.p(-o,-o,z+.22),l.p(d+o,-o,z+.22),l.p(d+o,0,z+.22),l.p(-o,0,z+.22),.2,edge=(1,1,0,1),cell=.2)
# ---------------- church
nv=at(.4955,150,14,1.6); nw=9.6
house(nv,nw,30,13.4,5.2,'stone',ov=.5,ovf=.35,T=.6,roof='slate'); archwin(nv,nw*.52,5.4,1.5,3.3,1); archwin(nv,nw*.5,14.3,.5,1.5,1,bars=False,lit=0); ledge(nv,nw,30,2.6,.12)
nl=nv.sub(0,30,0,-90); [archwin(nl,30-4.5-6*k,6,1.4,4,1) for k in range(4)]
nv.box('iron',nw/2-.05,nw/2+.05,-.3,-.2,18.6,20.4); nv.box('iron',nw/2-.45,nw/2+.45,-.3,-.2,19.6,19.7)
tw=nv.sub(nw+.1,-1.2,0,0); tz=24.4; w=7.0; tw.box('stone',0,w,0,w,-2,tz)
[ledge(tw,w,w,z) for z in(2.6,13.4)]; ledge(tw,w,w,tz-.2,.16)
tl=tw.sub(0,w,0,-90)
for q in(tw,tl):
    [archwin(q,w/2+d,18.9,.72,2.1,1,bars=False) for d in(-1.02,0,1.02)]
    for zz in(5.5,10.2): archwin(q,w*.62,zz,.42,1.3,1,bars=False,lit=0)
sp=tw.p(w/2,w/2,0)
def spire(z0,z1,r):
    n=8; f0=Fr((sp[0],sp[1],tw.o[2]),tw.yaw+22.5); rows=20; P=[[f0.p(math.cos(k/n*6.2832)*r*(1-t)**1.02,math.sin(k/n*6.2832)*r*(1-t)**1.02,z0+(z1-z0)*t) for k in range(n+1)] for t in[i/rows for i in range(rows+1)]]
    M('spire').grid(P)
spire(tz,48.5,3.75); tube('gold',(sp[0],sp[1],tw.o[2]+48.2),(sp[0],sp[1],tw.o[2]+51.2),.07,.05); tc=Fr((sp[0],sp[1],tw.o[2]),tw.yaw); tc.box('gold',-.5,.5,-.05,.05,50.2,50.32); tc.cyl('gold',0,0,48.6,49.1,.28,.28,8)
for k in range(4):
    q=tc.sub(0,0,0,90*k).sub(-w/2,-w/2,tz,0); g=4.9; M('stone').poly([q.p(.1,0,0),q.p(w-.1,0,0),q.p(w/2,0,g)])
    for sg in(-1,1):
        e=w/2+sg*(w/2+.12); a=[q.p(e,-.25,-.15),q.p(e,2.2,-.15),q.p(w/2,2.6,g+.15),q.p(w/2,-.25,g+.15)]; up=lambda p,h:(p[0],p[1],p[2]+h); M('slate').hexa([*a,*[up(p,.12) for p in a]])
        b=[up(p,.12) for p in a]; snow(*(b if sg<0 else b),.22,edge=(1,0,0,1),cell=.25)
    # the clock
    cz=1.55; R_=1.12; ring=[(w/2+math.cos(a)*R_,cz+math.sin(a)*R_) for a in[i/28*6.2832 for i in range(28)]]; M('clock').poly([q.p(a,-.06,b) for a,b in ring]); 
    for i in range(28): a,b=ring[i],ring[(i+1)%28]; o=lambda p,e:(w/2+(p[0]-w/2)*e,cz+(p[1]-cz)*e); c,d=o(b,1.12),o(a,1.12); M('gold').hexa([q.p(a[0],-.06,a[1]),q.p(b[0],-.06,b[1]),q.p(c[0],-.06,c[1]),q.p(d[0],-.06,d[1]),q.p(a[0],-.14,a[1]),q.p(b[0],-.14,b[1]),q.p(c[0],-.14,c[1]),q.p(d[0],-.14,d[1])])
    for i in range(12): a=i/12*6.2832; h_=Fr(q.p(w/2+math.sin(a)*.86,-.08,cz+math.cos(a)*.86),q.yaw); h_.box('gold',-.045,.045,-.02,0,-.1,.1)
    for a,l in((-.9,.55),(1.9,.85)): 
        s_,c_=math.sin(a),math.cos(a); M('gold').hexa([q.p(w/2+u_*c_+v_*s_,-.10-y_,cz-u_*s_+v_*c_) for y_ in(0,.03) for u_,v_ in((-.04,-.12),(.04,-.12),(.025,l),(-.025,l))])
say('church')
# ---------------- the inn
f=at(.313,146,-20,1.5); iw,idp=11,21
house(f,iw,idp,11.4,6.6,'orange',ov=1.1,ovf=.9,T=.75,trim='white')
for z,x0,x1,dy in((3.5,-.5,7.6,-1.9),(6.6,.6,7.6,-1.7),(10.1,-.2,6.6,-1.5)): rail(f,x0,x1,dy,0,z); flat(f,x0,x1,dy,-.3,z,.18,cell=.25)
for z,xs in((.4,(3.2,8.9)),(4.0,(1.2,3.0,5.0,6.6)),(7.2,(1.3,3.1,5.2,6.7)),(10.6,(1.6,3.4,5.0))): [window(f,x,z,1.0,1.75,0,frame='white',shut='green' if z<8 else None,lit=.8) for x in xs]
[window(f,x,13.3,.8,1.2,0,frame='white') for x in(4.2,5.5,6.8)]
r=f.sub(iw,0,0,90)
for z_ in(3.2,6.4,9.8): f.box('white',-.06,iw+.06,-.06,.02,z_,z_+.14); r.box('white',-.06,idp,-.06,.02,z_,z_+.14)
for z in(.8,4.3,7.8): [window(r,x,z,1.15,1.7,0,frame='white',shut='green',lit=.8) for x in(2,5.2,8.6,12,15.4,18.6)]
for k,x in enumerate((3.2,8.2,13.5)): # dormers on the big roof
    q=r.sub(x,1.1,11.9,0); house(q,2.3,4.2,1.7,1.1,'darkwood',ov=.35,ovf=.35,T=.4,base=1); window(q,1.15,.35,1.15,1.05,0,frame='white')
chimney(f,iw*.5+1.2,9,17,1.8)
f=at(.268,156,-14,1.3); house(f.sub(0,8,0,-90),8,9.5,6.4,4.6,'orange',ov=.7,T=.8,trim='white'); [window(f,x,3.4,.9,1.3,0,frame='white') for x in(2,5,7.6)]
f=at(.232,170,18,1.2); house(f,8.6,10,3.1,4.3,'darkwood',ov=.8,T=.7); window(f,4.3,.9,1.2,1.2,8); window(f,4.3,4,.9,.9,8)
f=at(.19,185,-10,1.2); house(f.sub(0,7,0,-90),7,9,3,3.2,'darkwood',ov=.7,T=.7); window(f,3,.9,1.2,1.1,8); window(f,6,.9,1.2,1.1,8)
say('inn')
# ---------------- hotel and its neighbours
f=at(.699,137,-23,2.0); hw_=13.2
house(f,hw_,19,8.6,6.1,'cream',ov=1.5,ovf=1.3,T=.8,trim='brown')
for z,xs in((.9,(1.5,3.5,5.6,8.0,10.2,12.0)),(3.75,(1.4,3.4,5.6,7.8,10.0,12.0)),(6.6,(3.4,5.6,7.7,9.9)),(9.6,(5.5,7.8))): [window(f,x,z,.95,1.4,2,frame='brown',shut='brown',lit=.86) for x in xs]
rail(f,-.1,hw_+.1,-1.2,0,.35,.95); rail(f,1.9,10.9,-1.35,0,3.3); rail(f,4.3,9.1,-1.3,0,6.2)
r=f.sub(hw_,0,0,90); [window(r,x,z,1,1.4,2,frame='brown',shut='brown',lit=.7) for z in(.9,3.75) for x in(2,5,8,11,14)]
chimney(f,hw_/2+2,6,13.2,1.5); chimney(f,hw_/2-1.2,11,14.2,1.2,.32); chimney(f,hw_/2+3.4,12,11.9,1.4)
f=at(.607,166,6,1.6); house(f.sub(0,13,0,-90),13,15.5,5.6,8.2,'grey',ov=.8,T=.75); [window(f,x,2.6,.85,1.4,3,frame='white',bars=(1,2),lit=.75) for x in(1.2,4,6.8,9.6,12.4,14.6)]; f.box('dark2',0,15.5,-.05,.1,-.5,1.7)
q=f.sub(5.2,1.2,6.4,0); house(q,4.6,6,1.4,3.1,'darkwood',ov=.6,ovf=.6,T=.6,base=1); window(q,2.3,.5,1.3,1.1,3,frame='brown')
f=at(.622,186,4,1.8); house(f.sub(0,12,0,-90),12,14,10.6,5.4,'grey',ov=1,T=.8); chimney(f,4.6,6,15.6,1.6,.5); chimney(f,9.4,6,15.6,1.6,.5)
[ (house(f.sub(1.4+3.2*k,.2,10.6,0),1.6,3,.7,.5,'white',ov=.3,ovf=.3,T=.5,base=1),window(f.sub(1.4+3.2*k,.2,10.6,0),.8,.1,.9,.6,3,frame='white')) for k in range(4)]
# yellow bays with pointed roofs, then the long cream house
f=at(.806,133,-6,2.0); house(f.sub(0,12,0,-90),12,15,9.4,5.8,'cream',ov=.9,T=.85); [window(f,x,z,.95,1.4,3,frame='brown',lit=.8) for x in(6.8,9.4,12) for z in(1.6,5)]
for k in range(2):
    x=.4+2.7*k; f.box('orange',x,x+2.1,-1.3,.2,-2,9.2); rail(f,x-.3,x+2.4,-2.2,-1.3,3.2,sn=True); rail(f,x-.3,x+2.4,-2.2,-1.3,6.4); [window(f,x+1.05,z,.9,1.6,3,y=-1.3,frame='brown') for z in(.6,3.7,6.9)]
    c=f.sub(x+1.05,-.4,9.2,45); c.cyl('slate',0,0,0,5.6,1.75,.03,4,smooth=False); snow(f.p(x-.2,-1.65,9.25),f.p(x+2.3,-1.65,9.25),f.p(x+1.5,-.8,11.6),f.p(x+.6,-.8,11.6),.25,cell=.2)
f=at(.80,158,-3,4.5); house(f.sub(0,14,0,-90),14,24,9.5,5.2,'cream',ov=.9,T=.9); chimney(f,8,7,14.4,1.4); chimney(f,17,8,14.2,1.4)
# low shops
f=at(.612,126,-4,1.35); f.box('darkwood',0,3.6,0,5,-1,2.2); house(f,3.6,5,1.9,1.2,'darkwood',ov=.5,T=.5); window(f,1.8,.3,1.5,1.2,4,frame='brown')
f=f.sub(4.4,1,0,0); f.box('redwood',0,17,0,6,-1,2.75); f.box('darkwood',-.4,17.4,-.9,6.2,2.75,3.0); flat(f,-.4,17.4,-.9,6.2,3.0,.6)
[window(f,x,.25,1.9,1.75,4,frame='darkwood',bars=(1,0),sill=False,lit=.85) for x in(2,5,8,11,14)]; f.box('orange',9.4,16.8,-.95,-.88,2.3,2.8)
say('hotel')
# ---------------- wooden houses on the right
f=at(.862,106,-24,2.2); house(f,5.2,9,4.6,2.4,'redwood',ov=.8,ovf=.8,T=.7,gablewood='darkwood'); rail(f,-.3,4,-1.1,0,2.3,.9); [window(f,x,2.7,.95,1.2,5,frame='brown',bars=(2,1)) for x in(1.2,2.7,4.2)]; window(f,2.6,.2,1,1.2,5,frame='brown'); r=f.sub(5.2,0,0,90); [window(r,x,2.6,1,1.2,5,frame='brown') for x in(2,5)]
f=at(.845,93,-30,1.5); house(f,4.2,8,2.9,1.7,'redwood',ov=.7,T=.65); window(f,2.1,1.1,1,1.1,5,frame='white')
f=at(.893,91,-44,2.0); house(f,7.6,24,6.2,4.3,'darkwood',ov=.9,ovf=1,T=.75,gablewood='brown'); [window(f,x,z,1.15,1.15,5,frame='brown',bars=(2,1),lit=.7) for z in(.5,3.4) for x in(1.4,3.7,6.0)]; [window(f,x,6.6,.9,1.1,5,frame='brown') for x in(3,4.7)]; rail(f,.2,7.4,-1.2,0,2.9,.9); r=f.sub(7.6,0,0,90); [window(r,x,3.4,1.2,1.1,5,frame='brown',lit=.6) for x in(3,7,11,15)]; chimney(f,5.4,8,9.2,1.4)
f=at(.931,73,-40,1.3); house(f,4.7,15,5.6,2.7,'white',ov=.8,ovf=.8,T=.75,gablewood='darkwood'); [window(f,x,z,.72,1.15,6,frame='brown',lit=.9) for z in(.7,3.3) for x in(1,2.35,3.7)]; window(f,2.35,6,.8,.9,6,frame='brown'); r=f.sub(4.7,0,0,90); r.box('darkwood',0,15,-.07,0,2.7,5.4); [window(r,x,3.2,1.3,1.2,6,frame='brown',bars=(2,1),y=-.07) for x in(1.8,4.6,7.4)]; r.box('darkwood',.5,9,-2.4,0,2.35,2.5); snow(r.p(.3,-2.6,2.5),r.p(9.2,-2.6,2.5),r.p(9.2,0,3.3),r.p(.3,0,3.3),.6)
def shed(u,y,yaw,w,d,h_,r_,g,z=.3,T=.8,wall='darkwood',win=1):
    f=at(u,y,yaw,z); house(f.sub(0,d,0,-90),d,w,h_,r_,wall,ov=.6,ovf=.6,T=T,base=2); [window(f,w*(k+1)/(win+1),h_*.45,.9,.7,g,frame='brown',lit=.7) for k in range(win)]; return f
shed(.722,75.5,-7,8.4,7,2.9,1.5,6,win=2); shed(.812,62.5,-12,5.2,5,2.3,1.1,6); shed(.888,55,-14,6.4,5.6,2.2,1.2,6,win=1); shed(.94,48.5,-16,6,5,1.5,1.1,6,win=0); shed(.955,60,-24,5,6,3.3,1.5,6)
shed(.285,107,-10,8,6,2.0,1.4,8,win=2); shed(.40,97,-6,6.2,5,2.1,1.2,8,win=1); shed(.345,103,4,4.5,4,1.6,1.0,8,win=1)
for u,y,yw,w_,d_,hh,rr,wa in((.945,186,-26,9,9,6,4,'cream'),(.90,182,18,8.5,9,5,3.6,'cream'),(.965,168,-20,10,8,4,3,'darkwood'),(.842,196,20,6,7,5,3.2,'orange'),(1.0,150,-30,9,9,6,4,'stone'),(.985,205,-16,9,8,5,3.6,'white')):
    f=at(u,y,yw); f=f.sub(0,0,-.6,0); house(f,w_,d_,hh,rr,wa,ov=1,T=.85,gablewood='darkwood'); [window(f,w_*k,z,.95,1.25,7,frame='brown',lit=.92) for k in(.22,.5,.78) for z in(.8,3.3) if z<hh-1]; window(f,w_/2,hh+.4,.9,1,7,frame='brown'); r=f.sub(0,d_,0,-90); [window(r,x,1,1,1.2,7,frame='brown',lit=.6) for x in(2,5)]; chimney(f,w_*.6,d_*.5,hh+rr*.75,1.6)
say('right')
# ---------------- waterside: fences, landing stages, lamps, cars, a boat
def fence(us,mat='darkwood',h=1.05,off=.5):
    P=[(X(u,float(shore(u))+off),float(shore(u))+off) for u in us]
    for a,b in zip(P[:-1],P[1:]):
        L=math.dist(a,b); q=Fr((a[0],a[1],1.2),math.degrees(math.atan2(b[1]-a[1],b[0]-a[0]))); q.box(mat,-.08,.08,-.08,.08,-.4,h+.05); [q.box(mat,0,L,-.035,.035,z,z+.1) for z in(.35,.65,h-.1)]
        snow(q.p(0,-.1,h),q.p(L,-.1,h),q.p(L,.1,h),q.p(0,.1,h),.17,edge=(1,1,1,1),cell=.2)
        q.box('quay',-.02,L+.02,-.62,-.3,-1.4,-.12); snow(q.p(-.02,-.64,-.12),q.p(L+.02,-.64,-.12),q.p(L+.02,-.28,-.12),q.p(-.02,-.28,-.12),.16,edge=(1,0,1,0),cell=.25)
fence(np.linspace(.475,.56,12)); fence(np.linspace(.575,.70,17)); fence(np.linspace(.705,.722,4)); fence(np.linspace(.30,.395,9),h=.9); fence(np.linspace(.835,.885,8))
def dock(u,y,yaw,w,d,z=.75):
    f=at(u,y,yaw,0); f.box('darkwood',0,w,0,d,z-.22,z); flat(f,0,w,0,d,z,.4); [f.cyl('darkwood',x,yy,-.5,z+.9*(rnd.random()<.6),.11,n=7) for x in np.arange(.15,w,1.6) for yy in(-.1,d)]
dock(.168,150,-6,7,4); dock(.205,133,-8,7.5,5); dock(.255,121,-6,5,4); dock(.528,85,-8,4.5,4); dock(.44,96.5,0,3,3)
for u,y in((.532,84),(.548,83.4),(.575,84),(.506,90)): at(u,y,0,0).cyl('stonelight',0,0,-1,3.1,.16,n=9); flat(at(u,y,0,0),-.16,.16,-.16,.16,3.1,.22,cell=.08)
LAMPS=[]
for u,y,h_ in((.468,100,4.2),(.545,97,4.2),(.617,95,4.3),(.69,86.5,4.2),(.385,101,3.8),(.655,112,4.2),(.22,140,3.6)):
    f=at(u,y,0,1.15); f.cyl('iron',0,0,0,h_,.07,.045,8); f.cyl('iron',0,0,0,.6,.13,.09,8); f.cyl('lampglass',0,0,h_,h_+.42,.13,.21,6,smooth=False); f.cyl('iron',0,0,h_+.42,h_+.62,.27,.05,6,smooth=False); snow(f.p(-.24,-.24,h_+.5),f.p(.24,-.24,h_+.5),f.p(.24,.24,h_+.5),f.p(-.24,.24,h_+.5),.16,edge=(1,1,1,1),cell=.08); LAMPS.append(f.p(0,0,h_+.2))
def car(u,y,yaw,c,T=.3):
    f=at(u,y,yaw,1.2); L,B=4.2,1.75
    prof=[(0,.35),(.05,.72),(.95,.86),(1.5,1.38),(3.0,1.42),(3.75,.95),(4.15,.88),(4.2,.35)]
    rows=[[f.p(x,B/2+(yy-B/2)*(1 if z<.9 else .86),z) for x,z in prof] for yy in(0,B)]; me=M(c); me.grid(rows); me.poly(rows[0][::-1]); me.poly(rows[1])
    for a,b,z0,z1 in((1.25,2.15,.93,1.3),(2.25,3.3,.93,1.3)): M('dark').poly([f.p(a+.1,-.005+.1,z0),f.p(b,-.005+.1,z0),f.p(b-.1,.115,z1),f.p(a+.3,.115,z1)])
    M('dark').poly([f.p(1.0,.2,.9),f.p(1.0,B-.2,.9),f.p(1.46,B-.28,1.33),f.p(1.46,.28,1.33)])
    for x in(.85,3.35): 
        for yy in(-.02,B-.18): r=f.sub(x,yy,.33,0); P=[[r.p(math.cos(a)*.33,z,math.sin(a)*.33) for a in[k/12*6.2832 for k in range(13)]] for z in(0,.2)]; M('dark').grid(P); M('dark').poly(P[0][:-1])
    S=lambda x0,z0,x1,z1,t:snow(f.p(x0,.1,z0),f.p(x1,.1,z1),f.p(x1,B-.1,z1),f.p(x0,B-.1,z0),t,edge=(1,1,1,1),cell=.18)
    S(1.45,1.38,3.05,1.42,T); S(.05,.74,.95,.87,T*.8); S(3.72,.95,4.15,.9,T*.6)
for i,(u,y,yw,c) in enumerate(((.487,112,8,'carw'),(.515,116,-4,'cargrey'),(.505,104,20,'carred'),(.545,109,-12,'carw'),(.575,117,6,'carw'),(.60,99,172,'cardark'),(.64,97,166,'cargrey'),(.595,112,10,'cargrey'),(.628,108,-8,'carw'),(.668,103,175,'carw'))): car(u,y,yw,c,.28+.2*rnd.random())
for u,y,c in((.573,103,'cardark'),(.578,103.4,'carred'),(.236,134.5,'cardark'),(.63,89.5,'cardark')):
    f=at(u,y,0,1.3); f.cyl(c,0,0,.75,1.5,.24,.19,8); f.cyl('dark2',-.09,0,0,.8,.085,.1,6); f.cyl('dark2',.09,0,0,.8,.085,.1,6); f.cyl('skin',0,0,1.5,1.76,.1,.1,8); f.cyl('dark2',0,0,1.68,1.82,.125,.1,8)
for i in range(46): # shovelled heaps and buried things
    u=rnd.uniform(.17,.9); y=float(shore(u))+rnd.uniform(2,30); s=rnd.uniform(.5,1.5); q=at(u,y,rnd.uniform(0,90)); flat(q,-s,s,-s*.7,s*.7,-.1,rnd.uniform(.5,1.1),cell=.2)
def boat(u,y,yaw,L=11.2,B=3.0):
    f=at(u,y,yaw,0); xs=np.linspace(0,1,17); half=lambda t:B/2*np.clip(1-(np.clip((.16-t)/.16,0,1))**2.2,0,1)*(1-.18*ss(.8,1,t)); top=lambda t:.95+.35*(1-t)**3
    for nm,z0,z1,k0,k1 in(('carred',-.3,.12,.80,.9),('boatw',.12,1,.9,1.)):
        for sg in(-1,1): M(nm,smooth=True).grid([[f.p(t*L+(.5 if z==z0 else 0)*(1-t)**4,sg*float(half(t))*k,(top(t) if z==1 else z)) for t in xs] for z,k in((z0,k0),(z1,k1))])
    M('boatw').poly([f.p(L,-float(half(1)),-.3),f.p(L,float(half(1)),-.3),f.p(L,float(half(1)),.95),f.p(L,-float(half(1)),.95)])
    M('boatw').poly([f.p(t*L,-float(half(t))*.98,float(top(t))-.03) for t in xs]+[f.p(t*L,float(half(t))*.98,float(top(t))-.03) for t in xs[::-1]])
    for x0,x1,z,hh,g in((1.6,4.1,.95,.85,3),(4.1,5.6,.95,1.75,2),(5.6,9.6,.95,1.05,5)):
        f.box('boatw',x0,x1,-1.12,1.12,z,z+hh); n=g; ww=(x1-x0)/n
        for sd in(f.sub(0,-1.12,0,0),): [window(sd,x0+ww*(k+.5),z+hh-.72,ww-.16,.5,8,frame='boatw',bars=(0,0),sill=False) for k in range(n)]
        flat(f,x0-.12,x1+.12,-1.22,1.22,z+hh,.24,cell=.2)
    flat(f,.5,1.6,-.7,.7,1.0,.2,cell=.15); flat(f,9.6,11.1,-1.2,1.2,.95,.22,cell=.2); [f.cyl('iron',x,-1.3,.95,1.75,.02,n=5) for x in np.arange(9.7,11.2,.45)]; f.box('iron',9.7,11.15,-1.32,-1.29,1.72,1.76)
    f.cyl('iron',4.9,0,2.7,4.6,.03,n=5)
B4=arg.get('boat','in')
if B4=='only': # just the boat, on nothing: Glide sails it itself
    Mesh.all.clear(); WINS.clear(); boat(.302,86,-5); E={k:o for k,o in finish()}
    for o in E.values(): col.objects.link(o)
    lake=bpy.data.meshes.new('lake'); lake.from_pydata([(-2500,-60,0),(2500,-60,0),(2500,1100,0),(-2500,1100,0)],[],[(0,1,2,3)]); lk=bpy.data.objects.new('lake',lake); col.objects.link(lk); lk.is_holdout=True; objs=E; LAMPS=[]; SOLO=True
    exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'look.py')).read()); sys.exit()
if B4=='in': boat(.302,86,-5)
say('shore')
# ---------------- trees close by
def place(name,fn,u,y,s=1,rot=0,z=None):
    b=len(Mesh.all); fn(name); objs=[]
    return [(n,(X(u,y),y,gz(u,y) if z is None else z),s,rot) for n in(name,name+'s','bark') if n in Mesh.all]
SING=[]
def solo(tag,kind,u,y,h,seed,**k):
    keep=Mesh.all; Mesh.all={}; (fir if kind=='fir' else bare)(tag,tag+'_s',h=h,seed=seed,**k); SING.append((dict(Mesh.all),(X(u,y),y,gz(u,y)))); Mesh.all=keep
solo('needle','fir',.4635,128,13.2,3,whorls=58,per=21,rad=.27); solo('needle','fir',.527,136,8.6,5,whorls=44,per=20,rad=.36,snowy=.5)
for i,(u,y,h) in enumerate(((.243,158,11),(.213,164,9),(.225,150,7),(.262,150,6.5),(.345,128,4),(.71,118,3),(.742,116,2.6))): solo('needle','fir',u,y,h,20+i,whorls=34,per=16,rad=.27)
solo('bark','bare',.437,139,23,4,lv=9,spread=.5,r=.30); solo('bark','bare',.408,132,9,8,lv=6,spread=.7); solo('bark','bare',.255,139,6.5,9,lv=6,spread=.7); solo('bark','bare',.285,136,6,10,lv=6,spread=.7); solo('bark','bare',.30,133,5,11,lv=6,spread=.75); solo('bark','bare',.19,150,5,12,lv=6,spread=.7)
for i,(u,y,h) in enumerate(((.805,84,5),(.815,80,4.4),(.905,68,4.6),(.918,64,4),(.99,57,6),(.88,70,3.6),(.76,112,4),(.975,90,7))): solo('bark','bare',u,y,h,30+i,lv=6,spread=.8)
say('trees')
objs={k:o for k,o in finish()}
for o in objs.values(): col.objects.link(o)
for d,loc in SING:
    for k,o in ((k,make(k,s)) for k,s in d.items() if s.v): o.location=loc; col.objects.link(o); o['m']=k
say('meshes',sum(len(o.data.polygons) for o in col.objects))
# ---------------- land, lake, mountain
def gridmesh(name,P,mask=None,smooth=True):
    n,m,_=P.shape; idx=np.arange(n*m).reshape(n,m); q=np.stack([idx[:-1,:-1],idx[1:,:-1],idx[1:,1:],idx[:-1,1:]],-1).reshape(-1,4)
    if mask is not None: k=mask.reshape(-1); q=q[k[q].all(1)]
    me=bpy.data.meshes.new(name); me.vertices.add(n*m); me.vertices.foreach_set('co',P.astype(np.float32).ravel()); me.loops.add(len(q)*4); me.loops.foreach_set('vertex_index',q.ravel().astype(np.int32)); me.polygons.add(len(q)); me.polygons.foreach_set('loop_start',np.arange(0,len(q)*4,4,dtype=np.int32)); me.update(); me.polygons.foreach_set('use_smooth',np.full(len(q),smooth)); o=bpy.data.objects.new(name,me); col.objects.link(o); return o
us=np.linspace(.155,1.12,900); ts=np.linspace(0,1,520)
Un,Tn=np.meshgrid(us,ts,indexing='ij'); ys0=shore(Un)+.25*gn(Un*46,Un*0,2); Yn=ys0+(345-ys0)*Tn**1.7; Zn=ground(Un,Yn); Zn[:,0]=-.6; Zn[:,1]=.5+.3*gn(us*60,us*0,5)
uL=np.interp(Yn,[140,152,165,185,215,260,345],[.150,.157,.166,.176,.192,.206,.222])+.004*gn(Yn*.13,Yn*0,4); kL=ss(0,.006,Un-uL); Zn=np.where(kL<1,-.8+(Zn+.8)*kL,Zn)
gridmesh('ground',np.stack([X(Un,Yn),Yn,Zn],-1))

us=np.linspace(-.12,1.14,120); ys=np.linspace(345,960,30); Un,Yn=np.meshgrid(us,ys,indexing='ij'); gridmesh('flat',np.stack([X(Un,Yn),Yn,np.where(Un>.225,1.6,-1.)+0*Yn],-1),mask=Un>.215)
lake=bpy.data.meshes.new('lake'); lake.from_pydata([(-2500,-60,0),(2500,-60,0),(2500,1100,0),(-2500,1100,0)],[],[(0,1,2,3)]); lk=bpy.data.objects.new('lake',lake); col.objects.link(lk)
q=int(arg.get('mt','1')); us=np.linspace(-.16,1.16,1100//q); ts=np.linspace(0,1,950//q); U_,T_=np.meshgrid(us,ts,indexing='ij')
y0=np.interp(U_,[-.2,0,.17,.24,.4,.7,1.2],[960,955,945,900,860,820,800])+18*fbm(U_*22,U_*0+3,4,2); Y_=y0+2300*T_**1.25; X_=X(U_,Y_); D=(Y_-y0)/2300
Hm=np.interp(U_,[-.2,0,.12,.25,.45,.7,1.2],[620,760,980,1320,1750,2150,2350])
warp=fbm(X_/420,Y_/520,4,31); gul=ridged(X_/150+warp*.8,Y_/620,5,41); big=ridged(X_/620+.3,Y_/900,4,51); fine=ridged(X_/46+warp*2,Y_/120,4,61)
t=D*(1+.16*warp)+.055*(big-.35)*ss(.02,.2,D)+.05*(gul-.3)*ss(.03,.16,D)
st=t*9+fbm(X_/260,Y_/260,3,71)*1.1; ter=(np.floor(st)+ss(.12,.62,st-np.floor(st)))/9; k=ss(.12,.32,D)*np.interp(U_,[0,.3,.6,1],[.25,.4,.75,.9]); prof=(t*(1-k)+ter*k)
Zm=1.5+Hm*np.clip(prof,0,None)**1.08+11*(fine-.3)*ss(.05,.25,D)+9*fbm(X_/26,Y_/34,4,81)*ss(.0,.1,D); Zm[:,0]=-2
mt=gridmesh('mountain',np.stack([X_,Y_,Zm],-1)); say('mountain')
# the forest
gu=np.gradient(Zm,axis=0)/np.gradient(X_,axis=0); gy=np.gradient(Zm,axis=1)/np.maximum(np.gradient(Y_,axis=1),1e-3); slope=np.sqrt(gu**2+gy**2); V_=HOR-(Zm-C)/(H*Y_)
N=int(arg.get('trees','60000')); rg=np.random.default_rng(5); ii=rg.integers(1,U_.shape[0]-1,N*7); jj=(rg.random(N*7)**1.15*(U_.shape[1]*.62)).astype(int)+1
alt=Zm[ii,jj]; tl=np.interp(U_[ii,jj],[0,.3,.55,.75,1],[620,640,560,420,380])*(1+.45*fbm(X_[ii,jj]/230,Y_[ii,jj]/230,4,91)); dens=(1-ss(.62,1.12,alt/tl))*(1-ss(1.25,2.3,slope[ii,jj]))
chute=ss(.50,.66,ridged(X_[ii,jj]/210+Y_[ii,jj]/900,Y_[ii,jj]/1500,3,101)); dens*=1-.9*chute; dens=np.maximum(dens,.05*(slope[ii,jj]<1.6)*(alt<1300))
uu,vv=U_[ii,jj],V_[ii,jj]; mead=((uu-.262)/.052)**2+((vv-.70)/.062)**2+.5*gn(uu*60,vv*60,7); dens*=ss(.75,1.15,mead); keep=rg.random(N*7)<dens; keep&=np.cumsum(keep)<=N; ii,jj=ii[keep],jj[keep]; say('forest',len(ii))
def scatter(name,src,px,py,pz,sz,seed):
    """copies of a small tree on every point"""
    r=np.random.default_rng(seed); a=r.random(len(px))*6.283; tri=np.array([0,2.0944,4.1888]); k=(sz/ (3*math.sqrt(3)/4)**.5)[:,None]; co=np.stack([px[:,None]+np.cos(a[:,None]+tri)*k,py[:,None]+np.sin(a[:,None]+tri)*k,np.repeat(pz[:,None],3,1)],-1).reshape(-1,3)
    me=bpy.data.meshes.new(name); me.from_pydata(co.tolist(),[],np.arange(len(co)).reshape(-1,3).tolist()); o=bpy.data.objects.new(name,me); col.objects.link(o); o.instance_type='FACES'; o.use_instance_faces_scale=True; o.show_instancer_for_render=False
    for s in src: s.parent=o
KEEP=Mesh.all
def variants(n,fn):
    out=[]
    for i in range(n):
        Mesh.all={}; fn(i); L=[]
        for k,s in Mesh.all.items():
            o=make(k,s); o['m']=k; col.objects.link(o); L.append(o)
        out.append(L)
    return out
far=variants(6,lambda i:fir('fneedle','fneedle_s',h=1.,seed=50+i,whorls=15,per=8,twigs=False,snowy=(.35,.5,.65,.3,.55,.45)[i],rad=.17+.02*(i%3)))
jx=rg.uniform(-.5,.5,len(ii)); jy=rg.uniform(-.5,.5,len(ii)); px=X_[ii,jj]+jx*(X_[ii+1,jj]-X_[ii,jj]); py=Y_[ii,jj]+jy*(Y_[ii,jj+1]-Y_[ii,jj]); pz=Zm[ii,jj]+jx*(Zm[ii+1,jj]-Zm[ii,jj])+jy*(Zm[ii,jj+1]-Zm[ii,jj])-.6; sz=rg.uniform(9,21,len(ii))*np.interp(Zm[ii,jj],[0,500,1200],[1,.9,.6])
which=rg.integers(0,6,len(ii))
for i in range(6): s=which==i; scatter('forest%d'%i,far[i],px[s],py[s],pz[s],sz[s],i)
bt=variants(4,lambda i:bare('bark','fneedle_s',h=8.,seed=70+i,lv=6,spread=.6,snowy=.55)); n=1500; hu=rg.uniform(.83,1.12,n*3); hy=rg.uniform(196,338,n*3); ok=(hu-.835)*3.2>(rg.random(n*3)*.35-.02); hu,hy=hu[ok][:n],hy[ok][:n]; which=rg.integers(0,4,len(hu)); hz=ground(hu,hy)
for i in range(4): s=which==i; scatter('hill%d'%i,bt[i],X(hu[s],hy[s]),hy[s],hz[s],rg.uniform(.45,1.15,s.sum()),40+i)
hs=variants(2,lambda i:fir('needle','needle_s',h=9.,seed=90+i,whorls=20,per=10,rad=.24)); hu=np.array([.93,.90,.87,.955,.98,1.0,.915,.86,.89]); hy=np.array([178,210,215,214,196,180,232,240,190]); 
for i in range(2): s=np.arange(9)%2==i; scatter('hillf%d'%i,hs[i],X(hu[s],hy[s]),hy[s],ground(hu[s],hy[s]),rg.uniform(.6,1.1,s.sum()),60+i)
bs=variants(1,lambda i:bare('bark','fneedle_s',h=8,seed=99,lv=5,spread=.7)); m=60; bu=rg.uniform(.16,.34,m); scatter('farbush',bs[0],X(bu,942+0*bu),942+0*bu,2+0*bu,rg.uniform(.8,2,m),77)
Mesh.all={}
# little houses on the far shore
rnd.seed(3)
for u,y,w_,d_,hh,rr,wa,zz in((.166,952,17,14,8,7,'cream',5),(.193,950,11,10,5,5,'darkwood',5),(.208,948,12,10,5,5,'white',5),(.05,948,12,9,5,5,'darkwood',2),(.075,948,14,9,5,5,'cream',2),(.10,946,10,9,4,5,'darkwood',2),(.022,950,12,9,5,5,'white',2),(.268,915,30,14,14,8,'cream',26),(.235,905,14,12,7,6,'cream',5),(.29,925,14,11,6,6,'white',18)):
    f=at(u,y,rnd.uniform(-25,25),zz); f=f.sub(0,0,-4,0); house(f,w_,d_,hh+4,rr,wa,ov=1.2,T=1.1,base=8); [window(f,w_*k,4+z,1.7,2.3,7,frame='white',lit=.8,bars=(0,0),sill=False) for k in(.2,.5,.8) for z in(1,4.6,8.4) if z<hh-2]
E2={k:o for k,o in finish()}
for k,o in E2.items(): o['m']=k; col.objects.link(o)
say('all',len(col.objects))
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'look.py')).read())
