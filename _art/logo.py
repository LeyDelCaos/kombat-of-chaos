#
# Copyright (C) 2006 - 2026 Ley del Caos
# Copyright (C) 2017 - 2026 Deivid Ignacio Parra (Deivid21)
#
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
#      http://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.
#

"""The game's logo: the letters, the face of El Caos over them, and the app's icons.
python3 logo.py  -> ../assets/img/kombat-letters.webp, kombat-face.webp, the icons, and logo.png (the whole logo, large)
It takes boss.jpg (see parts.py) and the face enlarged by enlarge.py: python3 enlarge.py face"""
import cv2,numpy as np,os
from PIL import Image,ImageDraw,ImageFont
from fontTools.ttLib import TTFont
HERE=os.path.dirname(os.path.abspath(__file__)); IMG=HERE+'/../assets/img/'
W,H=2400,1200; INK='#070206'; BONE='#cdb98f'; OUT=[(26,INK),(15,BONE),(10,'#2a0a06'),(5,INK)]; EYES=((120,300),(224,300))
Y,X=np.mgrid[0:H,0:W].astype(np.float32)
def font():
    p=HERE+'/new-rocker.ttf'
    if not os.path.exists(p): f=TTFont(HERE+'/../assets/fonts/new-rocker.woff2'); f.flavor=None; f.save(p)
    return p
def noise(w,h,s,o=4,seed=0):
    r=np.random.default_rng(seed); n=np.zeros((h,w),np.float32); a=1.
    for k in range(o):
        g=r.random((max(2,int(h/s))+2,max(2,int(w/s))+2)).astype(np.float32); n+=a*(cv2.resize(g,(w,h),interpolation=cv2.INTER_CUBIC)-.5); a*=.5; s=max(s/2,2)
    return n
def glyph(ch,size,x,y,rot=0):
    """a letter with its base at x, y (its middle)"""
    S=2; f=ImageFont.truetype(font(),int(size*S)); im=Image.new('L',(int(size*S*2.4),int(size*S*2.4)),0); d=ImageDraw.Draw(im); c=im.width/2; b=im.height*.7; d.text((c,b),ch,font=f,fill=255,anchor='ms'); i=np.array(im,np.float32)/255
    a=np.deg2rad(rot); M=np.array([[np.cos(a),-np.sin(a)],[np.sin(a),np.cos(a)]])/S; t=np.array([x,y])-M@np.array([c,b]); return cv2.warpAffine(cv2.GaussianBlur(i,(0,0),.7),np.hstack([M,t[:,None]]),(W,H),flags=cv2.INTER_LINEAR)
def word(t,size,cx,y,track=0):
    f=ImageFont.truetype(font(),400); ws=[f.getlength(c)*size/400+track for c in t]; x=cx-sum(ws)/2; m=np.zeros((H,W),np.float32)
    for c,w in zip(t,ws): m=np.maximum(m,glyph(c,size,x+w/2-track/2,y)); x+=w
    return m
def poly(pts,m=None):
    z=np.zeros((H*2,W*2),np.uint8); cv2.fillPoly(z,[np.round(np.array(pts,float)*2).astype(int)],255,cv2.LINE_AA); z=cv2.resize(z,(W,H),interpolation=cv2.INTER_AREA).astype(np.float32)/255; return z if m is None else np.maximum(m,z)
def thorn(a,b,c,bend=0.): 
    """a spike from the base a-b to its point c, curved"""
    a,b,c=[np.array(v,float) for v in (a,b,c)]; t=np.linspace(0,1,24)[:,None]; n=np.array([-(c-(a+b)/2)[1],(c-(a+b)/2)[0]])*bend; q=lambda p,m:(1-t)**2*p+2*t*(1-t)*m+t*t*c; return np.vstack([q(a,(a+c)/2+n+(a-(a+b)/2)*.1),q(b,(b+c)/2+n+(b-(a+b)/2)*.1)[::-1]])
def ind(m): return cv2.distanceTransform((m>.5).astype(np.uint8),cv2.DIST_L2,5)
def outd(m): return cv2.distanceTransform((m<=.5).astype(np.uint8),cv2.DIST_L2,5)
def sd(m):
    """how deep inside, or how far outside (below zero), smooth"""
    return ind(m)-outd(m)+(m-.5)*(np.abs(ind(m)-outd(m))<=1.5)
def grow(m,r): return np.clip(sd(m)+r+.5,0,1)
def rough(m,amp=5,s=26,seed=1): return np.clip(sd(m)+noise(W,H,s,4,seed)*amp*2+.5,0,1)
def relief(m,w,soft=1.2,tex=None,bump=0.,L=(-.45,-.8,.55)):
    h=np.minimum(ind(m),w).astype(np.float32); h=cv2.GaussianBlur(h,(0,0),soft)
    if tex is not None: h=h+tex*bump
    gx,gy=cv2.Sobel(h,cv2.CV_32F,1,0,ksize=3)/8,cv2.Sobel(h,cv2.CV_32F,0,1,ksize=3)/8; n=np.dstack([-gx,-gy,np.full_like(gx,.62)]); n/=np.linalg.norm(n,axis=2,keepdims=True); L=np.array(L)/np.linalg.norm(L); d=(n@L).clip(0,1); hv=L+np.array([0,0,1.]); hv/=np.linalg.norm(hv); return d,(n@hv).clip(0,1),n
def ramp(v,stops):
    """v 0..1 -> bgr. stops: (at, '#rrggbb')"""
    x=[s for s,_ in stops]; c=np.array([[int(h[i:i+2],16) for i in (5,3,1)] for _,h in stops],float); return np.dstack([np.interp(v,x,c[:,k]) for k in range(3)])
def rgb(h): return np.array([int(h[i:i+2],16) for i in (5,3,1)],float)
class Art:
    def __init__(s): s.c=np.zeros((H,W,3),np.float64); s.a=np.zeros((H,W),np.float64)
    def lay(s,c,a):
        a=np.asarray(a,float); c=np.broadcast_to(np.asarray(c,float),(H,W,3)); o=a+s.a*(1-a); s.c=np.where(o[...,None]>1e-4,(c*a[...,None]+s.c*(s.a*(1-a))[...,None])/np.maximum(o,1e-4)[...,None],0); s.a=o
    def light(s,c,a): s.c=np.clip(s.c+np.asarray(c,float)*np.asarray(a,float)[...,None],0,255); s.a=np.maximum(s.a,np.clip(a*np.max(c)/255,0,1)) 
    def glow(s,m,col,r,k=1.):
        """behind everything"""
        b=np.clip(cv2.GaussianBlur(m.astype(np.float32),(0,0),r)*k,0,1); c,a=s.c,s.a; s.c,s.a=np.zeros_like(c),np.zeros_like(a); s.lay(rgb(col),b); s.lay(c,a)
    def png(s): e=np.minimum(np.minimum(np.arange(W),np.arange(W)[::-1])[None,:],np.minimum(np.arange(H),np.arange(H)[::-1])[:,None])/46.; e=np.clip(e,0,1); s.a=s.a*(e*e*(3-2*e)); return np.dstack([s.c,s.a*255]).clip(0,255).astype(np.uint8)
def fire(m,n=9,seed=3,w=5.,length=230):
    """cracks: the line, 0..1, from the edges inwards"""
    r=np.random.default_rng(seed); e=np.argwhere((ind(m)>1)&(ind(m)<4)); z=np.zeros((H,W),np.uint8); gx,gy=cv2.Sobel(cv2.GaussianBlur(ind(m).astype(np.float32),(0,0),8),cv2.CV_32F,1,0),cv2.Sobel(cv2.GaussianBlur(ind(m).astype(np.float32),(0,0),8),cv2.CV_32F,0,1)
    def go(p,a,l,t):
        while l>0 and t>.8:
            st=r.uniform(9,22); q=p+np.array([np.cos(a),np.sin(a)])*st
            if not(0<=q[0]<W and 0<=q[1]<H) or m[int(q[1]),int(q[0])]<.5: break
            cv2.line(z,tuple(int(v*8) for v in p),tuple(int(v*8) for v in q),255,max(1,int(round(t))),cv2.LINE_AA,3); p=q; a+=r.normal(0,.55); l-=st; t*=.94
            if r.random()<.13: go(p,a+r.choice([-1,1])*r.uniform(.6,1.2),l*.5,t*.7)
    for _ in range(n): y,x=e[r.integers(len(e))]; go(np.array([x,y],float),np.arctan2(gy[y,x],gx[y,x])+r.normal(0,.3),length*r.uniform(.6,1.2),w)
    return z.astype(np.float32)/255
def union(ms): return np.maximum.reduce(ms)
def arch(m,k=130,cx=W/2,half=1000.): 
    s=((X-cx)/half)**2; return cv2.remap(m.astype(np.float32),X,Y-k*s,cv2.INTER_LINEAR)
def sub(A,cy,size,track=14):
    """OF CHAOS"""
    m=word('OF CHAOS',size,W/2,cy,track); y0,y1=np.flatnonzero(m.max(1)>.5)[[0,-1]]; v=np.clip((Y-y0)/(y1-y0),0,1); A.lay(rgb('#ff3a10'),np.clip(cv2.GaussianBlur(grow(m,18),(0,0),18)*.9,0,1))
    for r,c in ((22,INK),(12,BONE),(8,INK)): A.lay(rgb(c),grow(m,r))
    d,s,_=relief(m,9,1.); A.lay((ramp(v,[(0,'#ffe3c4'),(.45,'#ff5426'),(1,'#7c0a08')])*(.55+.62*d)[...,None]+255*(s**40)[...,None]*.6).clip(0,255),m)
def molten(A,m,seed):
    """bone above, embers below, and fire in the cracks"""
    v=np.clip((Y-250)/470.,0,1); t=noise(W,H,70,5,5)*7+noise(W,H,16,3,8)*2.4; d,s,_=relief(m,34,1.6,t,.8); c=ramp(v,((0,'#fff4d8'),(.3,'#f0c078'),(.52,'#ff7a1e'),(.76,'#c62208'),(1,'#4a0506')))*(.34+.95*d)[...,None]+np.array([190,230,255.])*(s**26)[...,None]*.55; A.lay(c.clip(0,255),m)
    f=fire(m,3,seed,6)*m; A.lay(rgb('#140203'),np.clip(cv2.dilate(f,np.ones((5,5)))*.9,0,1)); A.light(rgb('#ff7a18'),f); A.light(rgb('#ff5a10'),np.clip(cv2.GaussianBlur(f,(0,0),9)*1.5,0,1)*m)
FACE=cv2.imread(os.path.join(os.environ.get('ART','.'),'face-4x.png'))
if FACE is None: raise SystemExit('missing face-4x.png in ART: python3 enlarge.py face')
FACE=FACE.astype(np.float32)
Q=[(28,206),(33,194),(45,182),(66,165),(95,153),(112,136),(142,122),(172,117),(202,122),(230,136),(249,153),(276,165),(293,177),(306,190),(313,204),(309,214),(299,205),(284,203),(284,214),(293,222),(304,240),(297,246),(292,247),(299,262),(307,284),(303,301),(296,312),(299,347),(296,354),(285,351),(275,361),(278,381),(270,392),(268,414),(262,430),(236,445),(222,462),(204,486),(196,488),(186,476),(173,470),(161,476),(152,488),(143,486),(125,462),(111,445),(85,430),(80,412),(77,392),(68,381),(72,361),(61,351),(49,356),(45,347),(51,312),(42,300),(36,285),(45,262),(52,249),(33,247),(35,238),(52,224),(60,214),(56,204),(42,204),(33,214)]
CUT=[(40,392),(76,391),(88,400),(101,415),(115,429),(130,441),(147,463),(151,452),(174,437),(198,452),(202,463),(217,441),(232,429),(246,415),(259,400),(271,391),(310,392),(310,520),(40,520)]
def curve(q,n=6):
    """a closed line through its points, rounded"""
    p=np.array(q,float); a,b,c,d=np.roll(p,1,0),p,np.roll(p,-1,0),np.roll(p,-2,0); o=[]
    for i in range(len(p)):
        for t in np.arange(n)/n: o.append(.5*(2*b[i]+(c[i]-a[i])*t+(2*a[i]-5*b[i]+4*c[i]-d[i])*t*t+(3*b[i]-a[i]-3*c[i]+d[i])*t**3))
    return o
X0,Y0,X1,Y1=6,96,336,512                                                    # the window of the face, in units of the drawing
def face(w=1000):
    """bgr, alpha with its outline, and the jaw's mask, w pixels wide"""
    k=w/(X1-X0); h=int(round((Y1-Y0)*k)); M=np.array([[k/4,0,(-20-X0)*k],[0,k/4,(80-Y0)*k]],np.float32); f=k/4; src=cv2.GaussianBlur(FACE,(0,0),max(.01,.45/f-.2)) if f<.8 else FACE; c=cv2.warpAffine(src,M,(w,h),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).clip(0,255)
    def pl(q,s=5): z=np.zeros((h*2,w*2),np.uint8); cv2.fillPoly(z,[np.round((np.array(q,float)-[X0,Y0])*k*2).astype(int)],255); z=cv2.GaussianBlur(cv2.resize(z,(w,h),interpolation=cv2.INTER_AREA),(0,0),s*k/8)/255.; return np.clip((z-.5)*3+.5,0,1).astype(np.float32)
    a=pl(curve(Q)); d=cv2.distanceTransform((a<=.5).astype(np.uint8),cv2.DIST_L2,5)-cv2.distanceTransform((a>.5).astype(np.uint8),cv2.DIST_L2,5); d=np.where(d>2*k,cv2.GaussianBlur(d,(0,0),2.2*k),d); o=lambda r:np.clip(r*k-d+.5,0,1)
    C=np.zeros((h,w,3)); C[:]=rgb(INK); C=C*(1-(o(7.6)-o(4.6))[...,None])+rgb(BONE)*(o(7.6)-o(4.6))[...,None]; C=C*(1-a[...,None])+c*a[...,None]; Yk,Xk=np.mgrid[0:h,0:w]
    for ex,ey in EYES:
        px,py=(ex-X0)*k,(ey-Y0)*k; e=np.hypot((Xk-px)/1.5,Yk-py)/k; C+=rgb('#ff5a14')*(np.exp(-(e/15)**2)*.6)[...,None]+np.array([170,225,255.])*(np.exp(-(e/6)**2)*.8)[...,None]
    return C.clip(0,255),o(12.5),pl(CUT,2)
def letters(mask=None):
    A=Art(); L=[glyph(c,s,x,690+dy,r) for c,s,x,r,dy in (('K',560,345,-3,22),('O',480,722,-1,-2),('M',480,1094,0,0),('B',480,1463,0,0),('A',490,1766,1,-1),('T',560,2050,3,22))]
    T=[[thorn((240,642),(305,667),(70,850),.12),thorn((235,350),(305,312),(64,140),-.12),thorn((400,652),(470,642),(560,850),-.1)],[],[thorn((1000,680),(1040,680),(985,795),.08)],[thorn((1445,690),(1490,690),(1470,805),-.08)],[],[thorn((2112,342),(2126,400),(2330,140),.12),thorn((2012,662),(2085,652),(1925,870),.1)]]
    L=[arch(rough(union([m]+[poly(q) for q in t]),1.6,30),-26,1200,1000.) for m,t in zip(L,T)]; al=union(L); A.lay(rgb('#ff3408'),np.clip(cv2.GaussianBlur(grow(al,34),(0,0),30)*.85,0,1)*(1 if mask is None else 1-.82*mask))
    for r,c in OUT[:1]: A.lay(rgb(c),grow(al,r))
    for i in (0,5,1,4,2,3):
        for r,c in OUT: A.lay(rgb(c),grow(L[i],r))
        molten(A,L[i],4+i)
    sub(A,985,205); return A
W2,H2,FW,TOP=2400,1560,650,20
def full():
    """the whole logo: the face behind the letters. Gives it whole, and the letters alone"""
    c,a,_=face(FW); h,w=a.shape; x=1200-w//2; dy=H2-H-12; z=np.zeros((H2,W2),np.float32); z[TOP:TOP+h,x:x+w]=a; m=np.zeros((H,W),np.float32); m[:H2-dy]=z[dy:][:H]; l=letters(cv2.GaussianBlur(m,(0,0),7)).png(); p=np.zeros((H2,W2,4),np.float32)
    def lay(q,y):
        q=q[:H2-y].astype(np.float32); s=p[y:y+len(q)]; al=q[...,3:]/255; o=al+s[...,3:]/255*(1-al); s[...,:3]=np.where(o>.001,(q[...,:3]*al+s[...,:3]*s[...,3:]/255*(1-al))/np.maximum(o,.001),0); s[...,3:]=o*255
    g=np.clip(cv2.GaussianBlur(z,(0,0),30),0,1)*255*np.clip(np.arange(H2)/44,0,1)[:,None]; lay(np.dstack([np.broadcast_to(rgb('#ff3408'),(H2,W2,3)),g]),0); C=np.zeros((H2,W2,4),np.float32); C[TOP:TOP+h,x:x+w]=np.dstack([c,a*255]); lay(C,0); lay(l,dy); L=np.zeros((H2,W2,4),np.uint8); L[dy:dy+H]=l[:H2-dy]; return p.clip(0,255).astype(np.uint8),L
def small(p,w,h=None):
    """with its edges clean"""
    f=p.astype(np.float32); a=f[...,3:]/255; n=(w,h or round(w*p.shape[0]/p.shape[1])); r=cv2.resize(np.dstack([f[...,:3]*a,a]),n,interpolation=cv2.INTER_AREA); return np.dstack([r[...,:3]/np.maximum(r[...,3:],.004),r[...,3:]*255]).clip(0,255).astype(np.uint8)
def icon(n,k,back=True):
    """the face over embers: k, how much of the square it takes"""
    N=1024; c,a,_=face(int(N*k*.8)); h,w=a.shape; Yi,Xi=np.mgrid[0:N,0:N]; d=np.hypot(Xi-N/2,Yi-N*.52)/(N*.72); b=ramp(np.clip(d,0,1),[(0,'#ff6a1c'),(.3,'#c42a0a'),(.62,'#4a0a08'),(1,'#0c0307')])*(1+cv2.resize(noise(W,H,90,5,7),(N,N))*.45)[...,None]; v=max(0,(h-N)//2+1); c,a=c[v:h-v],a[v:h-v]; h=a.shape[0]; y,x=(N-h)//2,(N-w)//2; g=np.zeros((N,N),np.float32); g[y:y+h,x:x+w]=a; s=cv2.GaussianBlur(np.roll(g,18,0),(0,0),22)[...,None]*.75; b=b*(1-s); q=b[y:y+h,x:x+w]; q[:]=q*(1-a[...,None])+c*a[...,None]; return cv2.resize(b.clip(0,255).astype(np.uint8),(n,n),interpolation=cv2.INTER_AREA)
def save(q,p,**k): Image.fromarray(cv2.cvtColor(q,cv2.COLOR_BGRA2RGBA)).save(p,**k)
if __name__=='__main__':
    p,l=full(); ys,xs=np.where(p[...,3]>6); B=lambda q:q[ys.min():ys.max()+1,xs.min():xs.max()+1]; p,l=B(p),B(l); save(p,HERE+'/logo.png'); save(small(l[362:],1400),IMG+'kombat-letters.webp',quality=82,method=6)
    c,a,j=face(1000); jaw=a*np.clip(cv2.dilate(j,np.ones((5,5))),0,1); y0=np.flatnonzero((jaw>.02).any(1))[0]-2; save(np.vstack([np.dstack([c,a*(1-j)*255]),np.dstack([c,jaw*255])[y0:]]).clip(0,255).astype(np.uint8),IMG+'kombat-face.webp',quality=82,method=6)
    for n,k,f in ((192,.95,'icons/icon-192.png'),(512,.95,'icons/icon-512.png'),(512,.74,'icons/icon-maskable-512.png'),(180,.93,'apple-touch-icon.png'),(32,1.12,'favicon.png')): Image.fromarray(icon(n,k)[...,::-1]).save(IMG+f,optimize=True)
