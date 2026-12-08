import json, math
d=json.load(open('route2.json')); P=d['pts']
SC=1.0; OX=40; OY=300
def at(s,lat=0):
  i=min(len(P)-1,max(0,round(s/2))); _,x,z,h,zn,hf=P[i]
  x2=x-math.cos(h)*lat; z2=z+math.sin(h)*lat
  return OX+z2*SC, OY-x2*SC, h
def f(v): return f"{v:.0f}"
COL={'start':'#4fa3e0','temple':'#e3b341','alley':'#e07a3f','market':'#d9445a','forest':'#3f9a52','tunnel':'#3b4157','fields':'#9cc04f','weir':'#8193ad'}
out=[]
# banks (white) then lane per zone
zones=[]
for p in P:
  if not zones or zones[-1][0]!=p[4]: zones.append([p[4],[]])
  zones[-1][1].append(p)
for zn,pts in zones:
  pts2=pts[::5]+[pts[-1]]
  path=' '.join(f"{f(OX+p[2]*SC)},{f(OY-p[1]*SC)}" for p in pts2)
  w=max(p[5] for p in pts)*2*SC
  out.append(f'<polyline points="{path}" fill="none" stroke="#f7f3e8" stroke-width="{w+5:.0f}" stroke-linejoin="round" stroke-linecap="round"/>')
for zn,pts in zones:
  pts2=pts[::5]+[pts[-1]]
  path=' '.join(f"{f(OX+p[2]*SC)},{f(OY-p[1]*SC)}" for p in pts2)
  w=max(p[5] for p in pts)*2*SC
  out.append(f'<polyline points="{path}" fill="none" stroke="{COL[zn]}" stroke-width="{w:.0f}" stroke-linejoin="round" stroke-linecap="round"/>')
print('\n'.join(out))

M=[]
def rot(h): return f"{(-h*180/math.pi)+0:.0f}"  # screen angle: forward = +X, heading h turns right=down
def ang(h): return -(-h*180/math.pi)  # placeholder
def fwd_deg(h):
  # forward (sin h, cos h) in world -> screen (dz, -dx) = (cos h, -sin h)
  return math.degrees(math.atan2(-math.sin(h), math.cos(h)))

MK=d['marks']; ZB=d['zones']
for s0,s1,lat in [(1700,1768,-8),(2054,2110,7)]:
  pts=' '.join(f"{f(at(s,lat)[0])},{f(at(s,lat)[1])}" for s in range(s0,s1+1,8))
  M.append(f'<polyline points="{pts}" fill="none" stroke="#1f6fd1" stroke-width="3" stroke-dasharray="6 5" stroke-linecap="round"/>')
pts=' '.join(f"{f(at(s)[0])},{f(at(s)[1])}" for s in range(1506,1671,6))
M.append(f'<polyline points="{pts}" fill="none" stroke="#141823" stroke-width="24" stroke-opacity="0.85" stroke-linejoin="round"/>')
M.append(f'<polyline points="{pts}" fill="none" stroke="#ffb547" stroke-width="2" stroke-dasharray="2 9"/>')
import random; random.seed(3)
for s in range(1250,1500,12):
  for side in (-1,1):
    for k in range(2):
      x,y,_=at(s+random.random()*10, side*(13+random.random()*20))
      M.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="{7+random.random()*6:.0f}" fill="#2f7a3f" fill-opacity="0.75"/>')
for i,s in enumerate(range(1262,1496,22)):
  if abs(s-1342)<14: continue
  x,y,_=at(s,(3.5 if i%2 else -3.5))
  M.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="3" fill="#6b4a2b" stroke="#f7f3e8" stroke-width="1"/>')
for s,lat in [(110,-5),(110,5),(504,0),(620,0),(1010,0),(1290,3),(1650,0),(1800,-7),(1800,7),(2140,0)]:
  x,y,h=at(s,lat); a=fwd_deg(h)
  M.append(f'<path d="M-5,-5 L1,0 L-5,5 M0,-5 L6,0 L0,5" transform="translate({f(x)},{f(y)}) rotate({a:.0f})" fill="none" stroke="#ffd23f" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>')
for s,lat in [(1060,6),(2000,-6)]:
  x,y,h=at(s,lat); a=fwd_deg(h)
  M.append(f'<path d="M-7,-6 L7,0 L-7,6 Z" transform="translate({f(x)},{f(y)}) rotate({a:.0f})" fill="#f39a1e" stroke="#1d1b18" stroke-width="1.2"/>')
def across(s,half,color,w):
  x1,y1,_=at(s,-half); x2,y2,_=at(s,half)
  M.append(f'<line x1="{f(x1)}" y1="{f(y1)}" x2="{f(x2)}" y2="{f(y2)}" stroke="{color}" stroke-width="{w}" stroke-linecap="round"/>')
for s in (1790,1822,1854): across(s,16,'#7a5c39',4)
across(2172,13,'#d8dde3',7); across(2172,13,'#1d1b18',1.5)
across(2120,13,'#6e7785',6)
across(166,10,'#c94a3a',4)
for s in (200,610,1000,1300,1710,2080):
  for k in range(5):
    lat=-6+3*k; x,y,_=at(s,lat)
    M.append(f'<rect x="{f(x-2.2)}" y="{f(y-2.2)}" width="4.4" height="4.4" fill="#ffffff" stroke="#7a3fa0" stroke-width="1"/>')
x,y,_=at(289,21); M.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="10" fill="#e3b341" stroke="#8a5a1f" stroke-width="2"/><circle cx="{f(x)}" cy="{f(y)}" r="3.5" fill="#fff3b0"/>')
x,y,_=at(1137,-22); M.append(f'<rect x="{f(x-10)}" y="{f(y-8)}" width="20" height="16" rx="2" fill="#b0533f" stroke="#5a2a20" stroke-width="2"/>')
x,y,_=at(1899,22); M.append(f'<g transform="translate({f(x)},{f(y)})"><line x1="-9" y1="0" x2="9" y2="0" stroke="#c94a3a" stroke-width="2.5"/><line x1="0" y1="-9" x2="0" y2="9" stroke="#c94a3a" stroke-width="2.5"/><circle r="2.5" fill="#3b4157"/></g>')
for s,c in ((16,'#2f7fd0'),(2244,'#3fa34d')): across(s,13,c,5)
x,y,_=at(2290); M.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="16" fill="#5e8a4a" stroke="#f7f3e8" stroke-width="2"/>')
# sharp-corner warning signs on the outside of each tight bend
P2=d['pts']
def warn(s_mid,turn_sign,half):
  x,y,h=at(s_mid,-turn_sign*(half+7))
  M.append(f'<g transform="translate({f(x)},{f(y)})"><rect x="-7" y="-5" width="14" height="10" rx="2" fill="#c8102e" stroke="#ffffff" stroke-width="1.5"/><path d="M{-3*turn_sign},-3 L{2*turn_sign},0 L{-3*turn_sign},3" fill="none" stroke="#ffffff" stroke-width="1.8"/></g>')
for key,sg,L,half in [('sq1',1,16,7),('sq2',-1,16,7),('sq3',-1,16,7),('sq4',1,16,7),('sq5',1,16,7),('sq6',-1,16,7),('sq7',-1,18,8),('sq8',1,18,8),('pin1',1,66,10),('pin2',-1,70,11),('pin3',1,70,13)]:
  warn(MK[key]+L/2,sg,half)
print('\n'.join(M))
B=[]
for i,zn in enumerate(['start','temple','alley','market','forest','tunnel','fields','weir']):
  a,b=ZB[zn]; x,y,h=at((a+b)/2); B.append((i+1,round(x),round(y)))
print('BADGES',B, file=__import__('sys').stderr)
S=[]; SB=[]

PINK='#ff4fa3'
def chord(a,la,b,lb,width_m,label):
  x1,y1,_=at(a,la); x2,y2,_=at(b,lb)
  S.append(f'<line x1="{f(x1)}" y1="{f(y1)}" x2="{f(x2)}" y2="{f(y2)}" stroke="#f7f3e8" stroke-width="{width_m*SC+5:.0f}" stroke-linecap="round"/>')
  S.append(f'<line x1="{f(x1)}" y1="{f(y1)}" x2="{f(x2)}" y2="{f(y2)}" stroke="{PINK}" stroke-width="{width_m*SC:.0f}" stroke-linecap="round"/>')
  S.append(f'<line x1="{f(x1)}" y1="{f(y1)}" x2="{f(x2)}" y2="{f(y2)}" stroke="#ffffff" stroke-width="1.5" stroke-dasharray="4 5"/>')
  # entry / exit gaps
  for x,y in ((x1,y1),(x2,y2)): S.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="4" fill="#ffffff" stroke="{PINK}" stroke-width="2"/>')
  # pillars along it
  for k in range(1,6):
    u=k/6; px=x1+(x2-x1)*u; py=y1+(y2-y1)*u
    nx,ny=-(y2-y1),(x2-x1); n=math.hypot(nx,ny); nx/=n; ny/=n
    side=1 if k%2 else -1
    S.append(f'<circle cx="{f(px+nx*side*2)}" cy="{f(py+ny*side*2)}" r="1.6" fill="#5b2a45"/>')
  SB.append((label,round((x1+x2)/2),round((y1+y2)/2)))
def flight(a,la,b,lb,bulge,label,blocks=0):
  x1,y1,h=at(a,la); x2,y2,_=at(b,lb)
  mx,my=(x1+x2)/2,(y1+y2)/2
  nx,ny=-(y2-y1),(x2-x1); n=math.hypot(nx,ny); nx/=n; ny/=n
  cx,cy=mx+nx*bulge,my+ny*bulge
  if blocks:
    for k in range(blocks):
      u=(k+1)/(blocks+1); bx=x1+(x2-x1)*u; by=y1+(y2-y1)*u
      S.append(f'<rect x="{f(bx-7)}" y="{f(by-7)}" width="14" height="14" rx="2" fill="#c9b9a2" stroke="#7a6a55" stroke-width="1.5" transform="rotate(20 {f(bx)} {f(by)})"/>')
  S.append(f'<path d="M{f(x1)},{f(y1)} Q{f(cx)},{f(cy)} {f(x2)},{f(y2)}" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 8"/>')
  S.append(f'<path d="M{f(x1)},{f(y1)} Q{f(cx)},{f(cy)} {f(x2)},{f(y2)}" fill="none" stroke="{PINK}" stroke-width="2.5" stroke-dasharray="7 5"/>')
  a2=fwd_deg(h)
  S.append(f'<path d="M-6,-5 L6,0 L-6,5 Z" transform="translate({f(x1)},{f(y1)}) rotate({a2:.0f})" fill="{PINK}" stroke="#ffffff" stroke-width="1.5"/>')
  S.append(f'<circle cx="{f(x2)}" cy="{f(y2)}" r="4" fill="#ffffff" stroke="{PINK}" stroke-width="2"/>')
  SB.append((label,round(cx),round(cy)))

chord(238,6,340,6,5,'A')
flight(662,4,764,0,-30,'B',blocks=3)
chord(1090,-6,1184,-6,5,'C')
flight(1342,-6,1412,-2,-34,'D')
flight(2172,0,2250,0,-26,'E')
print('\n'.join(S))
print('SB',SB, file=__import__('sys').stderr)
