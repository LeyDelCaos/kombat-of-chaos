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

"""Cuts a full-body illustration into the pieces of a puppet."""
import cv2,numpy as np,os
K=lambda r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,2*r+1))
def poly(shape,q):
    m=np.zeros(shape[:2],np.uint8); cv2.fillPoly(m,[np.round(np.array(q)*8).astype(int)],255,cv2.LINE_AA,3); return m>127
def V(ox,oy,z,*q): return [(ox+x/z,oy+y/z) for x,y in q]
def ink_edge(a,p,band=9,out=3,lum=58,free=None,bright=None):
    """the outline drawn by hand, taken to the ink: what is clear and touches the outside goes. free: cuts with no ink, kept as drawn"""
    p=p.astype(np.uint8); big=cv2.dilate(p,K(out)); core=cv2.erode(p,K(band)); l=cv2.GaussianBlur(a,(0,0),.7).max(2).astype(int)
    clear=(l>lum)&(core==0)
    if free is not None: clear&=~free;
    ou=big==0; walk=(clear|ou).astype(np.uint8); _,lab=cv2.connectedComponents(walk,connectivity=4); ids=np.unique(lab[ou&(lab>0)]); m=(big>0)&~np.isin(lab,ids)
    if free is not None: m&=~(free&(p==0))
    m=cv2.morphologyEx(m.astype(np.uint8),cv2.MORPH_OPEN,K(2)); c,lab,st,_=cv2.connectedComponentsWithStats(m); return lab==1+np.argmax(st[1:,4])
def even(m,s=2.2): return cv2.GaussianBlur(m.astype(np.float32),(0,0),s)>.5
def soft(m,s=.9): return np.clip((cv2.GaussianBlur(m.astype(np.float32),(0,0),s)-.25)/.6,0,1)
def fill(a,good,s=22):
    """paints over what covered the piece, from the cloth around it"""
    g=good.astype(np.float32); o=np.zeros_like(a,np.float32); w=np.zeros(g.shape,np.float32)
    for k in (s*4,s*2,s,s/2): b=cv2.GaussianBlur(a.astype(np.float32)*g[...,None],(0,0),k); n=cv2.GaussianBlur(g,(0,0),k); t=np.clip(n*6,0,1)[...,None]; o=o*(1-t)+(b/np.maximum(n,1e-4)[...,None])*t
    k=cv2.GaussianBlur(g,(0,0),2)[...,None]; k=np.where(good[...,None],k,0); return np.clip(a*k+o*(1-k),0,255).astype(np.uint8)
def save(n,a,m,x0,y0,x1,y1):
    al=soft(m)[y0:y1,x0:x1]; c=a[y0:y1,x0:x1].astype(np.float32); e=(al>.98).astype(np.float32); f=cv2.blur(c*e[...,None],(7,7))/np.maximum(cv2.blur(e,(7,7)),1e-3)[...,None]; c=np.where(e[...,None]>0,c,f); return np.dstack([c,al*255]).clip(0,255).astype(np.uint8)

def quilt(a,hole,src,r=11,limit=4000):
    """fills a hole with bits of the same cloth, each the one that fits best what is around it"""
    a=a.copy(); H,W=hole.shape; hole=hole.copy(); n=2*r+1; ok=cv2.erode((src&~hole).astype(np.uint8),np.ones((n,n)),borderValue=0)[r:H-r,r:W-r]>0
    if not ok.any(): return a
    ref=a.copy(); conf=(~hole).astype(np.float32); area=src|hole; g=cv2.GaussianBlur(cv2.cvtColor(a,cv2.COLOR_BGR2GRAY).astype(np.float32),(0,0),1)
    for _ in range(limit):
        if not hole.any(): break
        ed=hole&(cv2.dilate((area&~hole).astype(np.uint8),np.ones((3,3)))>0); ys,xs=np.where(ed)
        if not len(ys): break
        c=cv2.boxFilter(conf,-1,(n,n)); gx,gy=cv2.Sobel(g,cv2.CV_32F,1,0),cv2.Sobel(g,cv2.CV_32F,0,1); e=cv2.boxFilter(np.hypot(gx,gy)*(~hole),-1,(n,n)); i=np.argmax(c[ys,xs]*(1+e[ys,xs]*.02)); y,x=int(np.clip(ys[i],r,H-r-1)),int(np.clip(xs[i],r,W-r-1))
        t=a[y-r:y+r+1,x-r:x+r+1]; m=((~hole)&area)[y-r:y+r+1,x-r:x+r+1].astype(np.uint8)
        d=cv2.matchTemplate(ref,t,cv2.TM_SQDIFF,mask=np.dstack([m]*3)); d=np.where(ok,np.nan_to_num(d,nan=1e18,posinf=1e18),1e18); v,u=np.unravel_index(np.argmin(d),d.shape); b=ref[v:v+n,u:u+n]; k=hole[y-r:y+r+1,x-r:x+r+1]
        a[y-r:y+r+1,x-r:x+r+1][k]=b[k]; conf[y-r:y+r+1,x-r:x+r+1][k]=c[y,x]*.9; g[y-r:y+r+1,x-r:x+r+1][k]=cv2.cvtColor(b,cv2.COLOR_BGR2GRAY)[k]; hole[y-r:y+r+1,x-r:x+r+1]=False
    return a

def art(n):
    """one of the illustrations: ART is the folder they are in"""
    a=cv2.imread(os.path.join(os.environ.get('ART','.'),n+'.jpg'))
    if a is None: raise SystemExit(f'missing {n}.jpg: set ART to the folder of the illustrations')
    return a
