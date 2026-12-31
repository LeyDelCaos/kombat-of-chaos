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

"""Puts a fighter's pieces together in one picture, facing right, and writes where each is: python3 atlas.py <id> ...  -> ../assets/fighters/<id>.webp and .json"""
import cv2,numpy as np,json,sys,os
def pack(sizes,W,H):
    """shelves, tallest first"""
    o={}; x=y=h=0
    for n,(w,t) in sorted(sizes.items(),key=lambda q:-q[1][1]):
        if x+w+3>W: x,y,h=0,y+h+3,0
        if y+t>H or w>W: return None
        o[n]=(x,y); x+=w+3; h=max(h,t)
    return o
def figure(n):
    """name -> dict(im, o: its corner, k: pixels to a unit of its own drawing, w: that drawing's width if it is to be turned, j: joints), and the rig"""
    if n=='deivid':
        import deivid as M; R={}
        for p,(i,o) in M.PC.items(): R[p]=dict(im=i,o=o,k=1.,w=M.W,j=M.J[p.split('.')[0]])
        return R,{q:((M.W-v[0],v[1]) if isinstance(v,tuple) else v) for q,v in M.RIG.items()}
    if n=='caos': import boss as band
    else: import band
    b,r=getattr(band,n)(); return b.PC,{q:((b.W-v[0],v[1]) if isinstance(v,tuple) and b.flip else v) for q,v in r.items()}
def build(n,out,W=2048,H=1024,most=1.0):
    PC,rig=figure(n); k=most
    while True:
        S={p:(int(np.ceil(d['im'].shape[1]*k)),int(np.ceil(d['im'].shape[0]*k))) for p,d in PC.items()}; at=pack(S,W,H)
        if at: break
        k*=.98
    A=np.zeros((H,W,4),np.uint8); parts={}; r1=lambda v:round(float(v),1)
    for p,d in PC.items():
        i=d['im']; h,w=i.shape[0]/d['k'],i.shape[1]/d['k']; x,y=d['o']; j=[list(q) for q in d['j']]
        if d['w']: i=i[:,::-1]; x=d['w']-x-w; j=[[d['w']-a,b] for a,b in j]
        f=i.astype(np.float32); al=f[...,3:]/255; r=cv2.resize(np.dstack([f[...,:3]*al,al]),S[p],interpolation=cv2.INTER_AREA if k<1 else cv2.INTER_CUBIC); q=r[...,3:]; c=np.where(q>.004,r[...,:3]/np.maximum(q,.004),0)
        a,b=at[p]; A[b:b+S[p][1],a:a+S[p][0]]=np.dstack([c,q*255]).clip(0,255).astype(np.uint8); parts[p]=dict(at=[a,b,*S[p]],o=[r1(v) for v in (x,y,w,h)],j=[[r1(v) for v in q] for q in j]);
        if 'unit' in d: parts[p]['unit']=d['unit']
    cv2.imwrite(f'{out}/{n}.webp',A,[cv2.IMWRITE_WEBP_QUALITY,90]); json.dump(dict(size=[W,H],rig=rig,parts=parts),open(f'{out}/{n}.json','w'),separators=(',',':')); print(n,'k',round(k,3),os.path.getsize(f'{out}/{n}.webp')//1024,'KB')
if __name__=='__main__':
    for n in sys.argv[1:]: build(n,os.path.join(os.path.dirname(os.path.abspath(__file__)),'../assets/fighters'))
