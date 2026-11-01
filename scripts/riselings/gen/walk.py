from px import *
import os, sys
from gen import split_float, breath_mid, components
OUT=sys.argv[1] if len(sys.argv)>1 else 'strips'
import json
base=load('brie-2')
ym=breath_mid(base); eb=eyes(base)
def feet_split(a):
    body=a.copy(); L=blank(); R=blank()
    for y in (30,31):
        for x in range(32):
            if a[y,x,3]:
                (L if x<16 else R)[y,x]=a[y,x]; body[y,x]=0
    return body,L,R
def pose(step=None,dy=0,blinkit=False,crouch=False,lean=0,flip=False,a=base):
    b=blink(a,eb) if blinkit else a
    body,L,R=feet_split(b)
    if crouch: body=compress(body,ym)
    if lean: body=tilt(body,14,lean)
    lf=shift(L,0,-1) if step=='L' else L
    rf=shift(R,0,-1) if step=='R' else R
    bdy=-1 if step in ('L','R') else 0
    f=over(over(shift(body,0,bdy),lf),rf)
    f=shift(f,0,dy)
    if flip: f=f[:, ::-1].copy()
    return f
GOLD=hexc('#F6D365')
fr=[]
# 0-7 idle
for i in range(8): fr.append(pose(crouch=i in (3,4),blinkit=i==6))
# 8-47 walk right (sprite faces "right" = unflipped with lean +1)
cyc=['L',None,'R',None]
for i in range(40): fr.append(pose(step=cyc[i%4],lean=1))
# 48-55 stop, look around
for i,fl in enumerate([False,False,True,True,False,False,True,False]): fr.append(pose(flip=fl,blinkit=i==5))
# 56-71 play: spark appears above, crouch, pounce, crumbs, happy hops
for i in range(16):
    if i<4:
        f=pose(dy=0); f=star(f,16,3-(i%2),2 if i%2 else 3)
    elif i<6:
        f=pose(crouch=True); f=star(f,16,3,3)
    elif i<9:
        f=pose(dy=[-3,-5,-4][i-6])
        if i==6: f=star(f,16,3,2)
    elif i<11:
        f=pose(dy=[-2,0][i-9])
        for j,(dx,dy) in enumerate([(-3,-1),(3,-2),(0,-3)]): put(f,16+dx*(i-8),4+dy+(i-9)*2,GOLD)
    else:
        k=i-11; f=pose(dy=[0,-2,-3,-2,0][k])
        for j,(sx,sy) in enumerate([(4,8),(27,7),(3,20),(28,19)]):
            if f[sy,sx,3]==0: f=star(f,sx,sy,TW[(k+j*2)%8])
    fr.append(f)
# 72-111 walk left
for i in range(40): fr.append(pose(step=cyc[i%4],lean=1,flip=True))
# 112-123 twirl with hops
for i in range(12):
    fl=(i//2)%2==1
    fr.append(pose(flip=fl,dy=[0,-1,-2,-1][i%4] if i<8 else 0,blinkit=i in (9,)))
# 124-139 sit idle
for i in range(16): fr.append(pose(crouch=(i%8) in (4,5,6,7),blinkit=i==10))
assert len(fr)==140
save_strip(fr,os.path.join(OUT,'walk_brie.png'),scale=2)
m=json.load(open(os.path.join(OUT,'manifest.json'))); m['walk_brie']={'n':140,'tick':100,'w':32,'h':32}; json.dump(m,open(os.path.join(OUT,'manifest.json'),'w'),indent=1)
print('ok')
