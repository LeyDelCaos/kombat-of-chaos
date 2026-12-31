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

"""Mends torsos, hips and boots: where a fist covered the cloth, the other half of the same jacket is laid over it."""
import cv2,numpy as np,limbs as Z
def straight(d):
    q,o,j,k=Z.turn(d); a=q[...,3]; return np.where(a[...,None]>.02,q[...,:3]/np.maximum(a,.02)[...,None],0).clip(0,255).astype(np.uint8),a.astype(np.float32),j,o,k
def spread(c,a,s=9):
    """the colour of the piece, carried on past its edge"""
    g=(a>.9).astype(np.float32); f=c.astype(np.float32); o=f.copy(); w=cv2.GaussianBlur(g,(0,0),s); b=cv2.GaussianBlur(f*g[...,None],(0,0),s)/np.maximum(w,1e-3)[...,None]; return np.where(g[...,None]>0,f,b)
def span(a):
    n,w=a.shape; l,r=np.full(n,np.nan),np.full(n,np.nan)
    for y in range(n):
        z=np.flatnonzero(a[y]>.5)
        if len(z)>8: l[y],r[y]=z[0],z[-1]
    i=np.arange(n); ok=~np.isnan(l); return np.interp(i,i[ok],l[ok]),np.interp(i,i[ok],r[ok])
def half(c,a,axis,rows=None):
    """the right half of a torso on a square: from the zip to the side, from top to bottom"""
    l,r=span(a); (x0,y0),(x1,y1)=axis; rows=rows or (y0,y1); Y=np.linspace(rows[0],rows[1],200); xc=x0+(x1-x0)*(Y-y0)/(y1-y0); rr=np.interp(Y,np.arange(len(r)),r)-7; s=np.linspace(0,1,120)[None,:]; X=xc[:,None]+(rr-xc)[:,None]*s; return cv2.remap(spread(c,a),X.astype(np.float32),Y[:,None].repeat(120,1).astype(np.float32),cv2.INTER_CUBIC)
def lay(sq,shape,a,axis,rows,left=True):
    """and back on the left half of another"""
    l,r=span(a); (x0,y0),(x1,y1)=axis; H,W=shape[:2]; Y,X=np.mgrid[0:H,0:W].astype(np.float32); xc=x0+(x1-x0)*(Y-y0)/(y1-y0); d=(xc-X)/np.maximum(xc-l[:,None]-4,5) if left else (X-xc)/np.maximum(r[:,None]-xc-4,5)
    v=(Y-rows[0])/(rows[1]-rows[0])*199; return cv2.remap(sq,np.clip(d*119,0,119).astype(np.float32),np.clip(v,0,199).astype(np.float32),cv2.INTER_CUBIC)
def harm(raw,c,a,o,flip):
    """what had been painted over"""
    r=raw[:,::-1] if flip else raw; x,y=int(round(o[0])),int(round(o[1])); r=r[y:y+c.shape[0],x:x+c.shape[1]]; d=np.abs(r.astype(int)-c.astype(int)).max(2)>14; e=cv2.erode((a>.5).astype(np.uint8),np.ones((13,13),np.uint8))>0; d=cv2.morphologyEx((d&e).astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3))); d=cv2.morphologyEx(d,cv2.MORPH_CLOSE,np.ones((17,17))); return d>0
def clone(c,a,new,m):
    m=(m&(a>.5)).astype(np.uint8); m[:3]=m[-3:]=0; m[:,:3]=m[:,-3:]=0; ys,xs=np.where(m); p=(int((xs.min()+xs.max())//2),int((ys.min()+ys.max())//2)); b=spread(c,a).clip(0,255).astype(np.uint8)
    pad=80; P=lambda i: cv2.copyMakeBorder(i,pad,pad,pad,pad,cv2.BORDER_REPLICATE); M=cv2.copyMakeBorder(m*255,pad,pad,pad,pad,cv2.BORDER_CONSTANT); r=cv2.seamlessClone(P(new.clip(0,255).astype(np.uint8)),P(b),M,(p[0]+pad,p[1]+pad),cv2.NORMAL_CLONE)[pad:-pad,pad:-pad]
    k=cv2.GaussianBlur(cv2.erode(m,np.ones((3,3))).astype(np.float32),(0,0),1.5)[...,None]; return (c*(1-k)+r*k).clip(0,255).astype(np.uint8)
def calm(c,k,bright=1.):
    """less of the fire's colour on the cloth"""
    f=c.astype(np.float32); v=f.max(2,keepdims=True); m=(v[...,0]>25)&(v[...,0]<170); q=np.median((f/np.maximum(v,1))[m],0); return ((v*q)*k*bright+f*(1-k)).clip(0,255)
def sparks(c,a,hue=lambda b,g,r:(r-b>62)&(r>95)|(g-r>9)&(g>52),grow=4,r=6):
    i=c.astype(int); m=hue(i[...,0],i[...,1],i[...,2])&(a>.5); m=cv2.dilate(cv2.morphologyEx(m.astype(np.uint8),cv2.MORPH_OPEN,np.ones((2,2))),np.ones((2*grow+1,)*2)); return cv2.inpaint(c.clip(0,255).astype(np.uint8),m,r,cv2.INPAINT_TELEA)
def trim(a,q,s=1.5):
    m=np.zeros(a.shape,np.uint8); cv2.fillPoly(m,[np.round(np.array(q)).astype(int)],255,cv2.LINE_AA); m=cv2.GaussianBlur((a*(m/255.)),(0,0),s); return np.clip((m-.35)/.3,0,1).astype(np.float32)
def inked(c,a,w,pen=(12,9,11)):
    d=cv2.distanceTransform((a>.5).astype(np.uint8),cv2.DIST_L2,5); p=np.clip((w-d)*.7+.5,0,1)[...,None]; return (c*(1-p)+np.array(pen)*p).clip(0,255)

def specks(c,a,k=17,th=34):
    """the sparks that fly in front"""
    b=cv2.GaussianBlur(c.clip(0,255).astype(np.uint8).max(2),(0,0),.8); h=cv2.morphologyEx(b,cv2.MORPH_TOPHAT,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(k,k))); m=((h>th)&(a>.5)).astype(np.uint8); n,l,st,_=cv2.connectedComponentsWithStats(m); keep=np.isin(l,[i for i in range(1,n) if st[i,4]<260]); return cv2.inpaint(c.clip(0,255).astype(np.uint8),cv2.dilate(keep.astype(np.uint8),np.ones((9,9))),7,cv2.INPAINT_TELEA)
def lined(c,a,k=.42):
    """the inside of the collar, behind the neck"""
    a=a.copy(); c=c.astype(np.float32).copy(); cy=np.median(c[a>.9],0)*k
    for y in range(int(a.shape[0]*.45)):
        z=np.flatnonzero(a[y]>.5)
        if len(z)<2: continue
        g=np.diff(z); i=np.argmax(g)
        if g[i]>4: x0,x1=z[i]-4,z[i+1]+4; a[y,x0:x1]=1; c[y,x0:x1]=cy
    return c,a
