import numpy as np, glob
from PIL import Image
import os
# Pasta com os sprites 32x32 exportados em 8x (os mesmos de .specs/features/riselings/sprites)
SRC=os.environ.get('RISELINGS_SPRITES', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'sprites'))
EYE=(0x1a,0x16,0x26); WHITE=(255,255,255)
def hexc(h):
    h=h.lstrip('#'); return (int(h[0:2],16),int(h[2:4],16),int(h[4:6],16),255)
def load(name):
    f=os.path.join(SRC, name + '.png')
    return np.array(Image.open(f).convert('RGBA').resize((32,32),Image.NEAREST))
def blank(h=32,w=32): return np.zeros((h,w,4),np.uint8)
def bbox(a):
    ys,xs=np.where(a[:,:,3]>0)
    return xs.min(),ys.min(),xs.max(),ys.max()
def shift(a,dx,dy):
    h,w=a.shape[:2]; o=blank(h,w)
    for y in range(h):
        sy=y-dy
        if 0<=sy<h:
            for x in range(w):
                sx=x-dx
                if 0<=sx<w: o[y,x]=a[sy,sx]
    return o
def over(dst,src,dx=0,dy=0):
    o=dst.copy(); h,w=src.shape[:2]; H,W=o.shape[:2]
    for y in range(h):
        for x in range(w):
            if src[y,x,3]>0:
                X,Y=x+dx,y+dy
                if 0<=X<W and 0<=Y<H:
                    if src[y,x,3]==255: o[Y,X]=src[y,x]
                    else:
                        al=src[y,x,3]/255
                        if o[Y,X,3]==0: o[Y,X]=src[y,x]
                        else:
                            o[Y,X,:3]=(src[y,x,:3]*al+o[Y,X,:3]*(1-al)).astype(np.uint8); o[Y,X,3]=255
    return o
def put(a,x,y,c):
    if 0<=y<a.shape[0] and 0<=x<a.shape[1]: a[y,x]=c
def silhouette(a,c):
    o=blank(*a.shape[:2]); m=a[:,:,3]>0; o[m]=c; return o
def halo(a,c):
    """1px ring around opaque pixels"""
    m=a[:,:,3]>0; h,w=m.shape; o=blank(h,w)
    for y in range(h):
        for x in range(w):
            if not m[y,x]:
                for dy,dx in ((0,1),(1,0),(0,-1),(-1,0)):
                    Y,X=y+dy,x+dx
                    if 0<=Y<h and 0<=X<w and m[Y,X]: o[y,x]=c;break
    return over(o,a)
def compress(a,ymid,n=1):
    """breath: rows above ymid move down n, feet stay"""
    o=a.copy()
    for y in range(ymid,-1,-1):
        o[y]=a[y-n] if y-n>=0 else 0
    return o
def stretch(a,ymid):
    """rows above ymid move up 1 (inhale tall)"""
    o=a.copy()
    for y in range(0,ymid):
        o[y]=a[y+1]
    return o
def tilt(a,ycut,d):
    """rows above ycut shift x by d"""
    o=a.copy(); top=shift(a,d,0); o[:ycut]=top[:ycut]; return o
def flipx_region(a,y0,y1,x0,x1):
    o=a.copy(); reg=a[y0:y1,x0:x1][:, ::-1]; o[y0:y1,x0:x1]=reg; return o
def eyes(a):
    h,w=a.shape[:2]; m=np.zeros((h,w),bool)
    for y in range(h):
        for x in range(w):
            if a[y,x,3] and tuple(a[y,x,:3]) in (EYE,WHITE): m[y,x]=True
    seen=np.zeros_like(m); comps=[]
    for y in range(h):
        for x in range(w):
            if m[y,x] and not seen[y,x]:
                st=[(y,x)]; seen[y,x]=True; c=[]
                while st:
                    cy,cx=st.pop(); c.append((cy,cx))
                    for dy in (-1,0,1):
                        for dx in (-1,0,1):
                            Y,X=cy+dy,cx+dx
                            if 0<=Y<h and 0<=X<w and m[Y,X] and not seen[Y,X]:
                                seen[Y,X]=True; st.append((Y,X))
                comps.append(c)
    out=[]
    for c in comps:
        ys=[p[0] for p in c]; xs=[p[1] for p in c]
        has_dark=any(tuple(a[p][:3])==EYE for p in c)
        if has_dark and len(c)<=8 and max(ys)-min(ys)<=3 and max(xs)-min(xs)<=3:
            out.append((min(xs),min(ys),max(xs),max(ys)))
    return out
def blink(a,eyeboxes=None):
    o=a.copy()
    boxes=eyeboxes if eyeboxes is not None else eyes(a)
    for x0,y0,x1,y1 in boxes:
        for x in range(x0,x1+1):
            skin=a[y0-1,x].copy()
            for y in range(y0,y1+1): o[y,x]=skin
            o[y1,x]=(*EYE,255)
    return o
def star(a,x,y,size,c=hexc('#F6D365'),core=hexc('#FFF6D6')):
    if size<=0: return a
    o=a.copy()
    if size==1: put(o,x,y,c); return o
    if size==2:
        for dx,dy in ((0,0),(1,0),(-1,0),(0,1),(0,-1)): put(o,x+dx,y+dy,c)
        put(o,x,y,core); return o
    for dx,dy in ((0,0),(1,0),(-1,0),(0,1),(0,-1),(2,0),(-2,0),(0,2),(0,-2)): put(o,x+dx,y+dy,c)
    put(o,x,y,core); return o
TW=[0,1,2,3,2,1,0,0]  # twinkle cycle
def recolor(a,mapping):
    o=a.copy()
    for src,dst in mapping.items():
        s=np.array(hexc(src)[:3]); m=(a[:,:,3]>0)&np.all(a[:,:,:3]==s,axis=2)
        o[m]=hexc(dst)
    return o
def colors(a):
    return {tuple(int(v) for v in a[y,x,:3]) for y in range(a.shape[0]) for x in range(a.shape[1]) if a[y,x,3]}
def brighten(a,mask_colors,f):
    o=a.copy()
    for y in range(a.shape[0]):
        for x in range(a.shape[1]):
            if a[y,x,3] and tuple(int(v) for v in a[y,x,:3]) in mask_colors:
                o[y,x,:3]=np.clip(a[y,x,:3].astype(int)+f,0,255)
    return o
def save_strip(frames,path,scale=4):
    h,w=frames[0].shape[:2]
    s=blank(h,w*len(frames))
    for i,f in enumerate(frames): s[:,i*w:(i+1)*w]=f
    Image.fromarray(s).resize((w*len(frames)*scale,h*scale),Image.NEAREST).save(path,optimize=True)
def preview(frames,path,scale=3,cols=12,bg=(22,23,26,255)):
    h,w=frames[0].shape[:2]; rows=(len(frames)+cols-1)//cols
    s=Image.new('RGBA',(cols*(w+2)*scale,rows*(h+2)*scale),bg)
    for i,f in enumerate(frames):
        im=Image.fromarray(f).resize((w*scale,h*scale),Image.NEAREST)
        s.alpha_composite(im,((i%cols)*(w+2)*scale,(i//cols)*(h+2)*scale))
    s.save(path)
