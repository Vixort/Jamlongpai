import math, json, sys
HALF = {'start':14,'temple':11,'alley':7,'market':11,'forest':10,'tunnel':8,'fields':18,'weir':10}
# (len, turn deg right+, zone, half?, mark?)
segs = [
 (80,0,'start'),(70,0,'start'),
 (30,0,'temple',9,'gate'),
 (40,-90,'temple',10),(36,0,'temple',10,'tA0'),(66,180,'temple',10,'pin1'),(36,0,'temple',10,'tA1'),(40,-90,'temple',10),
 (40,0,'temple',12),
 (30,0,'alley'),(16,90,'alley',7,'sq1'),(40,0,'alley'),(16,-90,'alley',7,'sq2'),(40,0,'alley'),
 (16,-90,'alley',7,'sq3'),(46,0,'alley'),(16,90,'alley',7,'sq4'),(34,0,'alley',7,'Bjump'),
 (16,90,'alley',7,'sq5'),(36,0,'alley'),(16,-90,'alley',7,'sq6'),(40,0,'alley',8,'Bland'),
 (40,0,'market'),(36,-70,'market',11,'ess'),(40,140,'market'),(40,-140,'market'),(36,70,'market'),
 (40,0,'market'),(40,90,'market'),(30,0,'market',11,'tC0'),(70,-180,'market',11,'pin2'),(30,0,'market',11,'tC1'),(40,90,'market'),
 (40,0,'forest'),(60,-40,'forest'),(50,35,'forest',10,'Dlog'),(60,-40,'forest'),(50,45,'forest'),
 (50,0,'tunnel',8,'tun'),(18,-90,'tunnel',8,'sq7'),(36,0,'tunnel'),(18,90,'tunnel',8,'sq8'),(50,0,'tunnel'),
 (40,0,'fields',16),(60,-60,'fields',16),(90,0,'fields',16,'dikes'),(70,180,'fields',13,'pin3'),(50,0,'fields',13),(70,-120,'fields',14),
 (50,0,'weir'),(60,0,'weir',12,'bridge'),(70,0,'weir',13,'weirjump'),(40,0,'weir',13,'finish'),
]
pts=[]; x=z=h=0; s=0; marks={}; T=0; bad=[]
zb={}
for sg in segs:
  L,t,zn=sg[0],sg[1],sg[2]; half=sg[3] if len(sg)>3 else HALF[zn]
  if len(sg)>4: marks[sg[4]]=s
  zb.setdefault(zn,[s,s])
  if t:
    R=L/math.radians(abs(t))
    if R<half+3: bad.append((s,zn,round(R,1),half))
  n=round(L/2); dh=-t*math.pi/180/n
  R=L/math.radians(abs(t)) if t else 1e9
  for k in range(n):
    pts.append((s,x,z,h,zn,half,R)); h+=dh; x+=math.sin(h)*2; z+=math.cos(h)*2; s+=2
  zb[zn][1]=s
pts.append((s,x,z,h,segs[-1][2],13,1e9))
total=s
print('total',total,'bad radius',bad)
md=1e9; where=None
for i in range(0,len(pts),2):
  for j in range(i+30,len(pts),2):
    if abs(pts[i][0]-pts[j][0])<60: continue
    d=math.hypot(pts[i][1]-pts[j][1],pts[i][2]-pts[j][2])
    need=pts[i][5]+pts[j][5]+12
    if d-need<md: md=d-need; where=(pts[i][0],pts[j][0],round(d))
print('min clearance beyond banks+12m',round(md),where)
xs=[p[1] for p in pts]; zs=[p[2] for p in pts]
print('bbox x',round(min(xs)),round(max(xs)),'z',round(min(zs)),round(max(zs)))
# lap time estimate: corner speed cap v<=1.45R (drift yaw ~1.6), top 25 (+boost ignored), accel 9, brake 14
V=[min(25,1.45*p[6]) for p in pts]
v=[0]*len(V); v[0]=0
for i in range(1,len(V)): v[i]=min(V[i],math.sqrt(v[i-1]**2+2*9*2))
for i in range(len(V)-2,-1,-1): v[i]=min(v[i],math.sqrt(v[i+1]**2+2*14*2))
tt=sum(2/max(1,(v[i]+v[i+1])/2) for i in range(len(v)-1))
print('est clean lap (no boosts)',round(tt,1),'s; straight-only would be',round(total/25,1))
print('marks',marks); print('zones',zb)
json.dump({'pts':[[p[0],round(p[1],1),round(p[2],1),round(p[3],4),p[4],p[5]] for p in pts],'total':total,'marks':marks,'zones':zb},open('route2.json','w'))
