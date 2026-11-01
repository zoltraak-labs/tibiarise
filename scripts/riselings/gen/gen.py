import json, os, math
from px import *
import sys
OUT=sys.argv[1] if len(sys.argv)>1 else 'strips'; os.makedirs(OUT,exist_ok=True)
MAN={}
def emit(name,frames,tick):
    save_strip(frames,f'{OUT}/{name}.png'); MAN[name]={'n':len(frames),'tick':tick,'w':frames[0].shape[1],'h':frames[0].shape[0]}
PETS={
 'brie': dict(egg='egg-brie',st=['brie-1','brie-2','brie-3','brie-lend'],blink=True,glow='#A9C1E0'),
 'pipo': dict(egg='egg-pipo',st=['pipo-1','pipo-2','pipo-3','pipo-lend'],blink=True,glow='#F6D365'),
 'brasa':dict(egg='egg-brasa',st=['brasa-1','brasa-2','brasa-3','brasa-lend'],blink=True,glow='#D2AEFF'),
 'musgo':dict(egg='egg-musgo',st=['musgo-1','musgo-2','musgo-3','musgo-lend'],blink=False,glow='#7FE3AC'),
 'bo':   dict(egg='egg-bo',st=['bo-1','bo-2','bo-3','bo-lend'],blink=False,glow='#FFA676'),
}
LIGHT=hexc('#FFF4C2'); LIGHT2=hexc('#FFFFFF'); GOLD=hexc('#F6D365')
# ---------- components ----------
def components(a):
    m=a[:,:,3]>0; h,w=m.shape; lab=-np.ones((h,w),int); comps=[]
    for y in range(h):
        for x in range(w):
            if m[y,x] and lab[y,x]<0:
                st=[(y,x)]; lab[y,x]=len(comps); c=[]
                while st:
                    cy,cx=st.pop(); c.append((cy,cx))
                    for dy in (-1,0,1):
                        for dx in (-1,0,1):
                            Y,X=cy+dy,cx+dx
                            if 0<=Y<h and 0<=X<w and m[Y,X] and lab[Y,X]<0: lab[Y,X]=len(comps); st.append((Y,X))
                comps.append(c)
    return comps
def split_float(a):
    comps=components(a); comps.sort(key=len,reverse=True)
    body=blank(); fl=[]
    for p in comps[0]: body[p]=a[p]
    for i,c in enumerate(comps[1:]):
        if len(c)>40:
            for p in c: body[p]=a[p]
        else:
            f=blank()
            for p in c: f[p]=a[p]
            fl.append(f)
    return body,fl
def breath_mid(a):
    x0,y0,x1,y1=bbox(a); return y0+int((y1-y0)*0.62)
# ---------- idle ----------
def idle_frames(pid,stage,a=None,n=16,blink_ok=None,aura_ref=None,levitate=False,sway=False):
    p=PETS.get(pid,{})
    a=load(p['st'][stage]) if a is None else a
    body,fl=split_float(a)
    ym=breath_mid(body)
    eb=eyes(body)
    if blink_ok is None: blink_ok=p.get('blink',True)
    auracols=None
    if aura_ref is not None: auracols={c for c in colors(a)-colors(aura_ref) if c[0]>180 and c[0]>=c[1]>c[2] and c[2]<170}
    fr=[]
    for i in range(n):
        b=body
        if blink_ok and i in (10,): b=blink(b,eb)
        if i%8 in (4,5,6,7): b=compress(b,ym)
        if sway: b=tilt(b,bbox(body)[1]+4,[0,0,1,1,0,0,-1,-1][i%8]*1 if i%4 in (2,3) else 0)
        f=b
        for k,fa in enumerate(fl):
            dy=[0,0,-1,-1,-1,-1,0,0][(i+k*3)%8]
            f=over(f,shift(fa,0,dy))
        if auracols:
            f2=f.copy()
            for y in range(32):
                for x in range(32):
                    if f[y,x,3] and tuple(int(v) for v in f[y,x,:3]) in auracols and (x+y-i*2)%10 in (0,1):
                        f2[y,x,:3]=np.clip(f[y,x,:3].astype(int)+70,0,255)
            f=f2
            for j,(sx,sy) in enumerate([(3,6),(28,12),(4,26),(27,28)]):
                if f[sy,sx,3]==0: f=star(f,sx,sy,TW[(i+j*2)%8] if TW[(i+j*2)%8]<3 else 2)
        if levitate: f=shift(f,0,[0,0,-1,-1,-1,-1,0,0][i%8])
        fr.append(f)
    return fr
def brasa_smoke(fr,stage):
    a=load(PETS['brasa']['st'][stage]); eb=eyes(a)
    mx=(eb[0][0]+eb[1][2])//2+1; my=eb[0][3]+3
    out=[]
    for i,f in enumerate(fr):
        g=f.copy()
        if 11<=i<=15:
            k=i-11
            for dx,dy in ((0,0),(1,-1),(-1,-1)):
                put(g,mx+dx+k//2,my-2-k*2+dy,hexc('#E6E8EC') if k<2 else hexc('#B9BCC4') if k<4 else hexc('#7A7D85'))
        out.append(g)
    return out
# ---------- egg ----------
def egg_base(pid,dy=2):
    return shift(load(PETS[pid]['egg']),0,dy)
def egg_geo(e):
    x0,y0,x1,y1=bbox(e); yc=y0+int((y1-y0)*0.66)
    zig=[0,-1,0,1,0,-1,-1,0,1,0,-1,0,1,1,0,-1,0,0]
    cy={x:yc+zig[(x-x0)%len(zig)] for x in range(x0,x1+1)}
    return x0,y0,x1,y1,cy
def outline_color(e):
    cs={}
    for y in range(32):
        for x in range(32):
            if e[y,x,3]: k=tuple(int(v) for v in e[y,x,:3]); cs[k]=cs.get(k,0)+1
    return min(cs,key=lambda c:sum(c))
def crack(e,stage,light=0):
    if stage==0: return e
    o=e.copy(); x0,y0,x1,y1,cy=egg_geo(e); oc=(*outline_color(e),255)
    inner=[x for x in range(x0+1,x1) if e[cy[x],x,3] and e[cy[x],x-1,3] and e[cy[x],x+1,3]]
    L={1:4,2:9,3:len(inner)}[stage]
    cols=inner[::-1][:L]
    for x in cols: o[cy[x],x]=oc
    if stage>=2:
        bx=cols[min(len(cols)-1,6)]
        put(o,bx,cy[bx]-1,oc); put(o,bx-1,cy[bx]-2,oc)
    if stage>=3:
        bx=cols[-3]; put(o,bx,cy[bx]+1,oc); put(o,bx+1,cy[bx]+2,oc)
        if light:
            lc=LIGHT if light==1 else LIGHT2
            for j,x in enumerate(cols):
                if j%3==1 and o[cy[x]-1,x,3] and tuple(o[cy[x]-1,x,:3])!=tuple(oc[:3]): o[cy[x]-1,x]=lc
                if light==2 and j%3==0 and o[cy[x]+1,x,3]: o[cy[x]+1,x]=lc
    return o
def egg_tilt(e,d):
    x0,y0,x1,y1=bbox(e); return tilt(tilt(e,y0+int((y1-y0)*0.45),d),y0+int((y1-y0)*0.2),d)
def egg_idle(pid,stage=0,n=16):
    e=crack(egg_base(pid),stage)
    seq=[]
    for i in range(n):
        f=e
        light=0
        if stage==3: light=1 if i%4<2 else 2
        if stage==3: f=crack(egg_base(pid),3,light)
        shake={0:{6:-1,8:1},1:{5:-1,6:1,7:-1},2:{4:-1,5:1,6:-1,7:1},3:{2:-1,3:1,4:-1,5:1,6:-1,7:1,10:-1,11:1}}[stage]
        if i in shake: f=egg_tilt(f,shake[i])
        if stage==0 and i in (12,13): f=shift(f,0,-1)
        seq.append(f)
    return seq
def pieces(e):
    x0,y0,x1,y1,cy=egg_geo(e); top=blank(); bot=blank()
    for y in range(32):
        for x in range(32):
            if e[y,x,3]:
                if x in cy and y<cy[x]: top[y,x]=e[y,x]
                else: bot[y,x]=e[y,x]
    return top,bot
def ring(f,cx,cy,r,c):
    o=f.copy()
    for t in range(0,360,8):
        x=int(round(cx+r*math.cos(math.radians(t)))); y=int(round(cy+r*math.sin(math.radians(t))))
        if 0<=x<32 and 0<=y<32 and o[y,x,3]==0: o[y,x]=c
    return o
def hatch(pid):
    e=egg_base(pid); e3=crack(e,3); baby=load(PETS[pid]['st'][0])
    gl=hexc(PETS[pid]['glow'])
    top,bot=pieces(crack(e,3)); ecol=e[bbox(e)[1]+5,bbox(e)[0]+4]
    fr=[]
    for i in range(4): fr.append(crack(e,3,1 if i%2==0 else 2))
    for d in [1,-1,1,-1,0,1,-1,1,-1,0]: fr.append(egg_tilt(crack(e,3,2),d))
    sq=compress(crack(e,3,2),bbox(e)[3]-3)
    fr+= [sq,sq]
    w=silhouette(e,LIGHT2); fr+=[halo(w,gl), ring(halo(w,gl),16,20,12,gl)]
    # burst
    parts=[(-1,-2),(1,-2),(-2,-1),(2,-1),(-1,-3),(2,-3)]
    for k in range(10):
        f=blank()
        b=baby if k>0 else silhouette(baby,LIGHT2)
        f=over(f,b)
        f=over(f,bot)
        if k<5: f=over(f,shift(top,k*2,-6*(k+1)))
        for j,(vx,vy) in enumerate(parts):
            if k<7:
                x=16+vx*(k+1)+(j%2); y=20+vy*(k+1)+k*k//3
                put(f,x,y,ecol)
        if k<4: f=ring(f,16,20,13+k*2,gl)
        sp=[(5,8),(27,9),(4,20),(28,22),(15,3)]
        for j,(sx,sy) in enumerate(sp):
            s=TW[(k+j*2)%8]
            if k>=2 and f[sy,sx,3]==0: f=star(f,sx,sy,s)
        fr.append(f)
    # hold: baby in shell, breathe, blink, sparkles fading
    ym=breath_mid(baby); eb=eyes(baby)
    for k in range(16):
        b=baby
        if k%8 in (4,5,6,7): b=compress(b,ym)
        if k==9 and PETS[pid]['blink']: b=blink(b,eb)
        if k in (1,2): b=shift(b,0,-1)
        f=over(blank(),b); f=over(f,bot)
        if k<6:
            for j,(sx,sy) in enumerate([(5,8),(27,9),(4,20),(28,22),(15,3)]):
                if f[sy,sx,3]==0: f=star(f,sx,sy,max(0,TW[(k+10+j*2)%8]-(k//3)))
        fr.append(f)
    for k in range(4): fr.append(fr[-16+k*2])
    return fr
# ---------- evolution ----------
def evolve(pid,s):
    A=load(PETS[pid]['st'][s]); B=load(PETS[pid]['st'][s+1])
    gl=hexc('#F6D365') if s==2 else hexc(PETS[pid]['glow'])
    WA=halo(silhouette(A,LIGHT2),gl); WB=halo(silhouette(B,LIGHT2),gl)
    fr=[]
    ia=idle_frames(pid,s)
    fr+=ia[:6]
    for c in 'AAWAAWAWAWWW': fr.append(A if c=='A' else WA)
    for c in 'aaabaabababbbb': fr.append(WA if c=='a' else WB)
    for r in (8,11,14):
        f=ring(WB,16,18,r,gl); f=ring(f,16,18,r-3,LIGHT) if r>8 else f; fr.append(f)
    ib=idle_frames(pid,s+1,aura_ref=A if s==2 else None)
    dirs=[(0,-1),(1,-1),(1,0),(1,1),(0,1),(-1,1),(-1,0),(-1,-1)]
    for k in range(8):
        f=ib[k]
        if k in (1,2): f=shift(f,0,-1)
        for j,(dx,dy) in enumerate(dirs):
            x=16+dx*(9+k*2); y=18+dy*(9+k*2)
            if 0<=x<32 and 0<=y<32 and f[y,x,3]==0: f=star(f,x,y,[3,3,2,2,2,1,1,0][k])
        fr.append(f)
    fr+=ib[8:16]+ib[0:8]
    return fr
# ---------- moods (Brie jovem) ----------
def moods():
    base=load('brie-2'); top=bbox(base)[1]
    res={}
    res['normal']=idle_frames('brie',1)
    def ovsplit(m):
        ov=blank(); bd=m.copy()
        for y in range(top):
            ov[y]=m[y]; bd[y]=0
        return bd,ov
    # radiante: bounce + twinkles
    m=load('state-radiante'); body,fl=split_float(m); fr=[]
    ym=breath_mid(body)
    for i in range(12):
        dy=[0,-1,-2,-2,-1,0,0,0,-1,-2,-1,0][i]
        f=shift(body if dy<0 else compress(body,ym) if i in (5,6) else body,0,dy)
        for k,fa in enumerate(fl):
            s=[1,1,0,0,1,1][(i+k*3)%6]
            if s: f=over(f,fa)
        for j,(sx,sy) in enumerate([(3,6),(28,5),(2,18)]):
            if f[sy,sx,3]==0: f=star(f,sx,sy,TW[(i+j*3)%8])
        fr.append(f)
    res['radiante']=fr
    # comendo: chomp + crumbs
    m=load('state-comendo'); ym=breath_mid(m); fr=[]
    crumbs=[(15,22),(18,22),(16,23)]
    for i in range(12):
        f=(compress(m,ym) if i%2==1 else m).copy()
        if i%4==1:
            for j,(cx,cy) in enumerate(crumbs): put(f,cx+(j-1)*2,cy+1+j,GOLD)
        if i%4==2:
            for j,(cx,cy) in enumerate(crumbs): put(f,cx+(j-1)*3,cy+3+j,hexc('#D9A93A'))
        fr.append(f)
    res['comendo']=fr
    # cochilando: slow breath + rising Zs
    m=load('state-cochilando'); bd,ov=split_float(m)
    # erase Z overlay (lavender pixels above top)
    clean=m.copy()
    for y in range(top+1):
        for x in range(32):
            if clean[y,x,3] and tuple(int(v) for v in clean[y,x,:3]) in ((0xc9,0xca,0xff),(0x8c,0x8d,0xff)): clean[y,x]=0
    ym=breath_mid(clean); fr=[]
    Z3=[(0,0),(1,0),(2,0),(1,1),(0,2),(1,2),(2,2)]
    Z4=[(0,0),(1,0),(2,0),(3,0),(2,1),(1,2),(0,3),(1,3),(2,3),(3,3)]
    for i in range(16):
        f=(compress(clean,ym) if 6<=i<14 else clean).copy()
        t=i%8; j=i//8
        x=21+t+j*2; y=6-t
        col=hexc('#C9CAFF') if t<5 else hexc('#8C8DFF')
        g=Z3 if t<3 else Z4
        if t<7:
            for dx,dy in g: put(f,x+dx,y+dy,col)
        fr.append(f)
    res['cochilando']=fr
    # curativo: dizzy sway + blink
    m=load('state-curativo'); eb=eyes(m); fr=[]
    for i in range(12):
        d=[0,0,1,1,1,0,0,-1,-1,-1,0,0][i]
        f=tilt(m,bbox(m)[1]+9,d)
        if i==8: f=blink(f,eb)
        fr.append(f)
    res['curativo']=fr
    # trofeu: trophy bobs, body hops
    m=load('state-trofeu'); bd,ov=ovsplit(m); ym=breath_mid(bd); fr=[]
    for i in range(12):
        tdy=[0,-1,-2,-2,-1,0,0,-1,-2,-2,-1,0][i]
        bdy=[0,0,0,-1,-1,0,0,0,0,-1,-1,0][i]
        f=shift(bd,0,bdy); f=over(f,shift(ov,0,tdy))
        for j,(sx,sy) in enumerate([(9,2),(23,2)]):
            if f[sy,sx,3]==0: f=star(f,sx,sy+tdy,TW[(i+j*4)%8])
        fr.append(f)
    res['trofeu']=fr
    # em chamas: flame flicker + bounce
    m=load('state-chamas'); bd,ov=ovsplit(m); ym=breath_mid(bd); fr=[]
    x0,y0,x1,y1=bbox(ov)
    for i in range(8):
        fo=ov
        if i%4==1: fo=flipx_region(ov,0,top,x0,x1+1)
        if i%4==2: fo=stretch(ov,top)
        if i%4==3: fo=recolor(flipx_region(ov,0,top,x0,x1+1),{'#ffd45c':'#fff0b8','#f07a4a':'#ffd45c'})
        f=over(compress(bd,ym) if i in (2,3,6,7) else bd, fo, 0, 1 if i in (2,3,6,7) else 0)
        if i%2==0: put(f,x0-1,top-2-(i%4),hexc('#F07A4A'))
        else: put(f,x1+1,top-3,hexc('#FFD45C'))
        fr.append(f)
    res['chamas']=fr
    return res
# ---------- faisca ----------
def faisca():
    A=load('faisca'); H=load('faisca-happy')
    body,fl=split_float(A); hb,_=split_float(H); eb=eyes(body)
    res={}
    fr=[]
    for i in range(16):
        dy=[0,0,-1,-1,-1,-1,0,0][i%8]
        b=blink(body,eb) if i==11 else body
        f=shift(b,0,dy)
        for k,fa in enumerate(fl):
            if [1,1,1,0,0,1,1,1][(i+k*3)%8]: f=over(f,fa)
        fr.append(f)
    res['faisca_idle']=fr
    # talking: mouth open/close alternating, happy eyes sometimes
    fr=[]
    for i in range(12):
        b=(hb if i in (8,9,10) else body).copy()
        if i%2==1:
            for x,y in ((15,17),(16,17)): b[y,x]=hexc('#26266B')
            b[18,15]=hexc('#F07B9B'); b[18,16]=hexc('#F07B9B')
        f=shift(b,0,[0,-1,-1,0][i%4] if i%4 in (1,2) else 0)
        for k,fa in enumerate(fl): f=over(f,fa)
        fr.append(f)
    res['faisca_fala']=fr
    # collecting sparks at server save
    fr=[]
    srcs=[(1,1),(30,2),(0,16),(31,15),(2,30),(29,30),(16,0),(16,31)]
    WF=halo(silhouette(body,LIGHT2),hexc('#A9AAFF'))
    for i in range(24):
        if i<12:
            f=shift(body,0,[0,0,-1,-1][i%4])
            t=i/11
            for j,(sx,sy) in enumerate(srcs):
                tt=max(0,min(1,t*1.3-j*0.04))
                x=int(round(sx+(16-sx)*tt)); y=int(round(sy+(16-sy)*tt))
                if tt<0.95 and f[y,x,3]==0: f=star(f,x,y,2 if (i+j)%3 else 1, c=hexc('#C9CAFF') if j%2 else GOLD)
        elif i<16:
            f=WF if i%2==0 else hb.copy()
            if i==14: f=ring(f,16,16,13,hexc('#A9AAFF'))
        else:
            f=over(blank(),hb)
            k=i-16
            f=star(f,16,30-0 if k<1 else min(31,26+k), 3 if k<2 else 2) if False else f
            for j,(dx,dy) in enumerate([(0,-1),(1,0),(0,1),(-1,0),(1,-1),(-1,1),(1,1),(-1,-1)]):
                x=16+dx*(10+k); y=16+dy*(10+k)
                if 0<=x<32 and 0<=y<32 and f[y,x,3]==0: f=star(f,x,y,[3,2,2,1,1,1,0,0][k], c=GOLD if j%2 else hexc('#C9CAFF'))
        fr.append(f)
    res['faisca_save']=fr
    return res
# ---------- feeding scene 64x32 ----------
def feeding(pid='brie',stage=0):
    F=load('faisca'); fb,ffl=split_float(F); H=load('faisca-happy'); hb,_=split_float(H)
    pet=load(PETS[pid]['st'][stage]); ym=breath_mid(pet); eb=eyes(pet)
    def scale_half(a):
        # 32->22ish: nearest downscale of faisca to fit left
        im=Image.fromarray(a).resize((22,22),Image.NEAREST); return np.array(im)
    fsmall=scale_half(fb); hsmall=scale_half(hb)
    WF=halo(silhouette(fsmall,LIGHT2),hexc('#A9AAFF'))
    px0,py0,px1,py1=bbox(pet)
    mouth=(32+(px0+px1)//2, (eb[0][3]+3) if eb else py0+int((py1-py0)*0.45))
    fr=[]
    for i in range(44):
        c=blank(32,64)
        fdy=[0,0,-1,-1][(i//2)%4]
        fs=fsmall
        if 6<=i<10: fs=WF if i%2==0 else fsmall
        if 10<=i<14: fs=hsmall
        c=over(c,fs,6,2+fdy)
        # pet
        p=pet
        if i<20 or i>=34:
            if (i//4)%2==1: p=compress(pet,ym)
            if i in (3,40) : p=blink(pet,eb)
        elif 20<=i<28:
            p=compress(pet,ym) if i%2==0 else pet
        elif 28<=i<34:
            p=shift(pet,0,[0,-1,-2,-2,-1,0][i-28])
        c=over(c,p,32,0)
        # spark flight
        if 10<=i<21:
            t=(i-10)/10
            sx=17+ (mouth[0]-17)*t; sy=24+(mouth[1]-24)*t - 10*math.sin(math.pi*t)
            c=star(c,int(round(sx)),int(round(sy)),3 if i%2==0 else 2)
            if i>10:
                t2=(i-11)/10; tx=17+(mouth[0]-17)*t2; ty=24+(mouth[1]-24)*t2-10*math.sin(math.pi*t2)
                put(c,int(round(tx)),int(round(ty)),hexc('#C9CAFF'))
        if 21<=i<28 and i%2==1:
            for j in range(3): put(c,mouth[0]-3+j*3,mouth[1]+1+(i-21)//2+j%2,GOLD)
        if 28<=i<36:
            for j,(sx,sy) in enumerate([(36,6),(60,8),(58,20)]):
                if c[sy,sx,3]==0: c=star(c,sx,sy,TW[(i-28+j*2)%8])
        fr.append(c)
    return fr

if __name__=='__main__':
    import sys
    for pid in PETS:
        for s in range(4):
            fr=idle_frames(pid,s,levitate=(pid=='bo' and s>=2),sway=(pid=='musgo'),aura_ref=load(PETS[pid]['st'][2]) if s==3 else None)
            if pid=='brasa': fr=brasa_smoke(fr,s)
            emit(f'idle_{pid}_{s}',fr,120)
        for st in range(4): emit(f'egg_{pid}_{st}',egg_idle(pid,st),110)
        emit(f'hatch_{pid}',hatch(pid),90)
        for s in range(3): emit(f'evo_{pid}_{s}',evolve(pid,s),90)
    for k,v in moods().items(): emit(f'mood_{k}',v,{'normal':120,'cochilando':160}.get(k,110))
    for k,v in faisca().items(): emit(k,v,110 if k!='faisca_save' else 100)
    emit('feed_brie',feeding('brie'),100)
    import extra; extra.setup(globals()); extra.emit_all(emit, MAN, OUT)
    json.dump(MAN,open(f'{OUT}/manifest.json','w'),indent=1)
    print(len(MAN))
