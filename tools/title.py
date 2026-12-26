"""MEDIA HUES in bell-bottom letters, swollen to fill the visor window. Writes a distance map: textures/title-*.webp"""
import numpy as np, hashlib, io, glob, os, re, sys
from PIL import Image
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'); W,H=.131,.080; NX,NY=2096,1280; RANGE=.010     # window half size and reach of the map, metres
def arc(cx,cy,rx,ry,a,b,n=30): t=np.radians(np.linspace(a,b,n)); return [(cx+rx*np.cos(k),cy+ry*np.sin(k)) for k in t]
def st(pts,r0,r1=None,p=1.): # a brush stroke, thickness runs from r0 to r1
    n=len(pts); r1=r0 if r1 is None else r1; return [(*q,r0+(r1-r0)*(i/(n-1))**p) for i,q in enumerate(pts)]
def stem(x,y0,y1,r,bell,n=9): return st([(x,y0+(y1-y0)*i/(n-1)) for i in range(n)],r,bell,3.2)
R=.165; B=.245; T=.120                                                                                                        # stem, bell, thin
L={ 'M':(1.42,[stem(.25,.40,1.08,R,B),st(arc(.48,.36,.225,.235,180,360),R*.92,R),stem(.71,.40,1.08,R,B*.88),st(arc(.94,.36,.225,.235,180,360),R*.92,R),stem(1.17,.40,1.08,R,B)]),
    'E':(.96,[st(arc(.50,.44,.32,.32,290,180)+arc(.52,.56,.34,.33,180,75),T,R*1.32,1.),st([(.30,.49),(.45,.49),(.63,.47)],T*.80,T*1.05),st(arc(.52,.56,.34,.33,90,45),R*1.30,R*1.05)]),
    'D':(1.03,[st([(.24,.13),(.24,.5),(.24,.87)],R,R),st([(.24,.15),(.40,.14)]+arc(.44,.5,.40,.35,-88,88)+[(.40,.86),(.24,.86)],T,R*1.05)]),
    'I':(.50,[stem(.25,-.04,1.08,R*1.08,B*1.05)]),
    'A':(1.12,[stem(.26,.46,1.08,R,B),st(arc(.56,.42,.30,.30,180,360),R*.95,R),stem(.86,.46,1.08,R,B),st([(.26,.63),(.86,.63)],T*.80)]),
    'H':(1.14,[stem(.26,-.05,1.08,R,B),stem(.88,-.05,1.08,R,B),st([(.26,.45),(.57,.41),(.88,.45)],T*.95)]),
    'U':(1.12,[st([(.25,-.05),(.25,.3),(.25,.55)],R,R*1.05),st(arc(.56,.55,.31,.29,180,0),R*1.05,R*1.40)[:],st([(.87,.55),(.87,.3),(.87,-.05)],R*1.40,R*.95)]),
    'S':(.98,[st(arc(.50,.295,.28,.195,330,90),T,R*.90)+st(arc(.49,.690,.30,.200,270,510),R*.90,R*.98)]) }
def field(strokes,x,y): # soft union of tapered strokes; negative inside
    out=np.full(x.shape,9.,np.float32)
    for s in strokes:
        d=np.full(x.shape,9.,np.float32)
        for (ax,ay,ar),(bx,by,br) in zip(s,s[1:]):
            ex,ey=bx-ax,by-ay; t=np.clip(((x-ax)*ex+(y-ay)*ey)/(ex*ex+ey*ey+1e-9),0,1); d=np.minimum(d,np.hypot(x-ax-ex*t,y-ay-ey*t)-(ar+(br-ar)*t))
        k=.035; h=np.clip(.5+.5*(out-d)/k,0,1); out=out+(d-out)*h-k*h*(1-h)
    q=np.abs(y-.5)-.5; r=.03; return np.where(np.maximum(out,q)>-r,np.hypot(np.maximum(out+r,0),np.maximum(q+r,0))-r+np.minimum(np.maximum(out+r,q+r),0),np.maximum(out,q))
u,v=np.meshgrid((np.arange(NX)+.5)/NX*2-1,(np.arange(NY)+.5)/NY*2-1); u=u.astype(np.float32); v=v.astype(np.float32)
top=-.83+.20*np.abs(u)**2.6; bot=.76-.20*np.abs(u)**2.6; mid=-.035+.085*np.sin(u*3.3-.25); GAP=.026; full=np.full(u.shape,9.,np.float32)     # swollen outside, a wave between the words
for word,a,b,half in (('MEDIA',top,mid-GAP,.875),('HUES',mid+GAP,bot,.845)):
    y=(v-a)/(b-a); wide=sum(L[c][0] for c in word); x=(u+half)/(2*half)*wide; o=0
    for c in word:
        w=L[c][0]; m=(x>o-.12)&(x<o+w+.12)&(y>-.15)&(y<1.15); full[m]=np.minimum(full[m],field(L[c][1],x[m]-o,y[m])+.012); o+=w
inside=full<0; px=2*W/NX
def far(seed): # distance to the nearest seed pixel, by jump flooding
    gy,gx=np.mgrid[0:NY,0:NX].astype(np.int32); by=np.where(seed,gy,-9999); bx=np.where(seed,gx,-9999); best=np.where(seed,0,1<<30).astype(np.int64); s=128
    while s:
        for dy in (-s,0,s):
            for dx in (-s,0,s):
                if not(dx or dy): continue
                ys=slice(max(0,dy),NY+min(0,dy)); yt=slice(max(0,-dy),NY+min(0,-dy)); xs=slice(max(0,dx),NX+min(0,dx)); xt=slice(max(0,-dx),NX+min(0,-dx))
                cy,cx=by[ys,xs],bx[ys,xs]; d=(cy-gy[yt,xt]).astype(np.int64)**2+(cx-gx[yt,xt]).astype(np.int64)**2; w=(d<best[yt,xt])&(cy>-9000)
                best[yt,xt]=np.where(w,d,best[yt,xt]); by[yt,xt]=np.where(w,cy,by[yt,xt]); bx[yt,xt]=np.where(w,cx,bx[yt,xt])
        s//=2
    return np.sqrt(np.minimum(best,1e7))
d=np.where(inside,-(far(~inside)-.5),far(inside)-.5)*px; 
for _ in range(3): # iron out the pixel steps
    for ax in (0,1): d=sum(np.roll(d,s,ax) for s in range(-3,4))/7
d=d.reshape(NY//2,2,NX//2,2).mean((1,3)); im=Image.fromarray(np.clip(np.round(127.5+d/RANGE*127.5),0,255).astype(np.uint8))
b=io.BytesIO(); im.convert('RGB').save(b,'webp',lossless=True,quality=100,method=6); [os.remove(f) for f in glob.glob(ROOT+'/textures/title-*')]; n=f'title-{hashlib.sha1(b.getvalue()).hexdigest()[:8]}.webp'; open(f'{ROOT}/textures/{n}','wb').write(b.getvalue()); print(n,im.size,len(b.getvalue())//1024,'KB')
# preview
os.makedirs(ROOT+'/reference',exist_ok=True); g=np.zeros((NY//2,NX//2,3),np.uint8); g[:]=(70,140,205); k=inside[::2,::2]; g[k]=(251,240,217); Image.fromarray(g).save(ROOT+'/reference/_v.png')
