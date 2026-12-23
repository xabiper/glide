# where things are in the picture: windows, lamps, chimneys, the tree
import json,math
W=.9;H=.9/1.508;C=7.5;HOR=.735; P=lambda p:(round(.5+p[0]/(W*p[1]),4),round(HOR-(p[2]-C)/(H*p[1]),4),round(46/p[1],3)); X=lambda u,y:(u-.5)*W*y
class F:
    def __init__(s,u,y,yaw,z): s.o=(X(u,y),y,z); a=math.radians(yaw); s.c=math.cos(a); s.s=math.sin(a)
    def p(s,x,y,z): return (s.o[0]+x*s.c-y*s.s,s.o[1]+x*s.s+y*s.c,s.o[2]+z)
d=json.load(open(__import__('sys').argv[1]+'/scene.json'))
seen=set(); out=[]
for x,y,z,w,h,g in d['wins']:
    u,v,_=P((x,y,z)); k=(round(u,2),round(v*66)/66,g)
    if 0<u<1 and k not in seen: seen.add(k); out.append((round(u*1000),round(v*1000),g))
print(json.dumps(out,separators=(',',':'))); print('lamps',[P(p) for p in d['lamps']])
print('stacks',[P(p) for p in (F(.699,137,-23,2.0).p(8.6,6,15.3),F(.313,146,-20,1.5).p(6.7,9,19.4),F(.622,186,4,1.8).p(9.4,6,17.8),F(.80,158,-3,4.5).p(17,8,16.2))])
x,y,z,h=d['fir']; print('fir',P((x,y,z)),P((x,y,z+h)),h/(H*y),z)
