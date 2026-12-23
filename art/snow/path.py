import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'scene.py')).read().split('\n'); exec('\n'.join(src[:16]))
P=lambda x,y,z:[round(.5+x/(W*y),4),round(HOR-(z-C)/(H*y),4),round(y,1)]
import json
def row(us,off): return [P(X(u,shore(u)+off),shore(u)+off,gz(u,shore(u)+off)+.02) for u in us]
print('PATHA',json.dumps(row([.44+.02*i for i in range(16)],1.8),separators=(',',':')))
print('PATHB',json.dumps(row([.10+.02*i for i in range(12)],5.),separators=(',',':')))
d=json.load(open(sys.argv[-1]+'/scene.json')); o=[]
for x,y,z,w,h,g in d['wins']:
    u,v,q=P(x,y,z); W_=w/(W*y); H_=h/(H*y)
    if .03<u<.985 and g in(0,1,2,3,5,6) and H_>.011: o.append([round(u*1e4),round(v*1e4),round(W_*1e4),round(H_*1e4),round(4600/y),g])
print('WINS',len(o),json.dumps(o,separators=(',',':')))
