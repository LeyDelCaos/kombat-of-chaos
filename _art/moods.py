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

"""Three faces from each head of the illustration: as it is, shouting and in pain. The mouth that grits its teeth is Christian's."""
import cv2,numpy as np
from heads import P,S,cut,im
# in the outline's own units: eyes [x, y, half width, half height, tilt], mouth [x, y, half width, tilt], chin y, where the jaw stops moving, half width of the jaw
F=dict(
misael=dict(eyes=[(388,566,52,25,4),(630,566,50,25,-2)],mouth=(517,832,82,0),chin=1010,end=1110,jaw=250,drop=52),
christian=dict(eyes=[(440,390,50,20,3),(622,394,44,20,-2)],mouth=(534,592,79,0),chin=890,end=985,jaw=200,drop=40),
daniel=dict(eyes=[(325,386,38,18,2),(480,391,32,18,0)],mouth=(410,572,58,0),chin=760,end=1000,jaw=130,drop=36),
eduardo=dict(eyes=[(365,340,55,28,-3),(562,316,42,25,-4)],mouth=(540,522,78,-8),chin=740,end=900,jaw=170,drop=46),
nikolas=dict(eyes=[(203,443,50,28,-6),(413,418,52,29,-8)],mouth=(328,650,92,-8),chin=860,end=960,jaw=220,drop=50))
sm=lambda a,b,x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def grid(h,w): y,x=np.mgrid[0:h,0:w].astype(np.float32); return x,y
def at(n,X,Y,o): ox,oy,z,_=P[n]; return np.array([(X/z+ox-o[0])*S,(Y/z+oy-o[1])*S])
def unit(n): return S/P[n][2]
def lay(a,b,m): return a*(1-m[...,None])+b*m[...,None]
def affine(src,sp,dst,dp,k,rot,flip=False):
    """a picture of src's size laid on dst: sp goes to dp, k times bigger, turned"""
    c,s=np.cos(np.radians(rot))*k,np.sin(np.radians(rot))*k; M=np.array([[c,-s],[s,c]]);
    if flip: M=M@np.diag([-1,1])
    return np.c_[M,np.array(dp)-M@np.array(sp)].astype(np.float32),(dst.shape[1],dst.shape[0])
def grit():
    """Christian's mouth, and what of it is laid on the rest"""
    a,_,_,o=cut('christian'); q=np.array([at('christian',x,y,o) for x,y in [(450,626),(462,602),(478,574),(500,561),(538,557),(578,557),(601,564),(611,585),(617,614),(607,629),(560,636),(500,636),(462,632)]])
    m=np.zeros(a.shape[:2],np.uint8); cv2.fillPoly(m,[q.astype(int)],255,cv2.LINE_AA); return a.astype(np.float32),cv2.GaussianBlur(m.astype(np.float32)/255,(0,0),2),at('christian',534,593,o)
def mouth(n,a,o):
    x,y,w,t=F[n]['mouth']; g,m,c=grit(); k=(w*unit(n))/(79*unit('christian')); A,sz=affine(g,c,a,at(n,x,y,o),k,t)
    return lay(a,cv2.warpAffine(g,A,sz,flags=cv2.INTER_CUBIC),np.clip(cv2.warpAffine(m,A,sz),0,1))
def calm_mouth(a,o):
    """Christian's own, closed, from his card"""
    x0,y0=880,2330; c=cv2.resize(im[y0:y0+110,x0:x0+130],None,fx=S,fy=S,interpolation=cv2.INTER_LANCZOS4).astype(np.float32)
    A,sz=affine(c,((942.8-x0)*S,(2358.6-y0)*S),a,at('christian',538,520,o),1.36,0,True); p=cv2.warpAffine(c,A,sz,flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
    q=np.array([at('christian',x,y,o) for x,y in [(425,560),(445,520),(490,512),(505,524),(538,526),(575,524),(590,512),(630,520),(655,560),(655,640),(625,690),(585,712),(490,712),(455,690),(425,640)]])
    m=np.zeros(a.shape[:2],np.uint8); cv2.fillPoly(m,[q.astype(int)],255); ys,xs=np.where(m>0); r=cv2.seamlessClone(np.clip(p,0,255).astype(np.uint8),np.clip(a,0,255).astype(np.uint8),m.copy(),(int((xs.min()+xs.max())/2),int((ys.min()+ys.max())/2)),cv2.NORMAL_CLONE).astype(np.float32)
    k=cv2.GaussianBlur(cv2.erode(m,np.ones((9,9)))/255.,(0,0),5).astype(np.float32); return lay(a,r*.35+p*.65,k)
def drop(n,a,al,o,d):
    """the jaw falls: the picture stretches along the line between the teeth, and gently on the cheeks"""
    f=F[n]; u=unit(n); x,y,w,t=f['mouth']; c=at(n,x,y,o); h,W=al.shape; X,Y=grid(h,W); d=d*u; end=at(n,0,f['end'],o)[1]; chin=at(n,0,f['chin'],o)[1]
    line=c[1]+(X-c[0])*np.tan(np.radians(t)); far=np.clip((np.abs(X-c[0])-w*u*.72)/(f['jaw']*u*.6),0,1); e=2.5+far*70*u*2; side=1-sm(f['jaw']*u*.75,f['jaw']*u*1.5,np.abs(X-c[0]))
    D=np.zeros_like(X); src=Y.copy()
    for _ in range(14):                                                              # where each point comes from
        D=d*side*sm(line-e*.5,line+e,src)*(1-sm(chin,end+d,src)); src=Y-D
    r=cv2.remap(a.astype(np.float32),X,src.astype(np.float32),cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE); ra=cv2.remap(al,X,src.astype(np.float32),cv2.INTER_LINEAR)
    # the dark of the mouth, and the tongue
    q=np.zeros((h,W),np.float32); A=cv2.getRotationMatrix2D((float(c[0]),float(c[1])),-t,1); wi=w*u*.93; top,bot=c[1]-2,c[1]+d+3; P_=np.array([(c[0]-wi*.93,top),(c[0]+wi*.93,top),(c[0]+wi,(top+bot)/2),(c[0]+wi*.95,bot),(c[0]-wi*.95,bot),(c[0]-wi,(top+bot)/2)]); P_=np.c_[P_,np.ones(6)]@A.T
    qq=np.zeros((h,W),np.uint8); cv2.fillPoly(qq,[P_.astype(int)],255,cv2.LINE_AA); q=cv2.GaussianBlur(qq/255.,(0,0),1.5).astype(np.float32); dark=np.zeros_like(r)+np.array([14,8,46],np.float32); r=lay(r,dark,q)
    tg=np.zeros((h,W),np.uint8); cv2.ellipse(tg,(int(c[0]),int(bot+3)),(int(wi*.62),int(d*.62)),t,180,360,255,-1,cv2.LINE_AA); tm=cv2.GaussianBlur(tg/255.,(0,0),1.6).astype(np.float32)*q; tc=np.zeros_like(r)+np.array([62,50,158],np.float32); tc[...,:]*=(.75+.4*sm(bot,bot-d*.6,Y))[...,None]; r=lay(r,tc,tm)
    R_=lambda dx,dy: c+np.array([dx*np.cos(np.radians(t))-dy*np.sin(np.radians(t)),dx*np.sin(np.radians(t))+dy*np.cos(np.radians(t))])
    for sg in (-1,1): r=stroke(r,[R_(sg*w*u*.74,-w*u*.30),R_(sg*w*u*1.10,d*.45),R_(sg*w*u*.90,d+w*u*.34)],3.4*u,2.2*u)
    return r,ra
def stroke(a,pts,w0,w1,col=(16,10,14),al=1.):
    p=np.array(pts,float); t=np.linspace(0,1,60)[:,None]; c=(1-t)**2*p[0]+2*t*(1-t)*p[1]+t*t*p[2]; m=np.zeros(a.shape[:2],np.uint8)
    for i,(x,y) in enumerate(c): r=w1+(w0-w1)*np.sin(np.pi*min(1,(i+4)/63)); cv2.circle(m,(int(x*8),int(y*8)),int(r*8),255,-1,cv2.LINE_AA,3)
    return lay(a,np.zeros_like(a)+np.array(col,np.float32),cv2.GaussianBlur(m/255.,(0,0),.8).astype(np.float32)*al)
def shut(n,a,o):
    """eyes shut tight"""
    u=unit(n)
    for i,(x,y,rx,ry,t) in enumerate(F[n]['eyes']):
        c=at(n,x,y,o); m=np.zeros(a.shape[:2],np.uint8); cv2.ellipse(m,(int(c[0]),int(c[1])),(int(rx*u),int(ry*u)),t,0,360,255,-1)
        yy,xx=int(c[1]+ry*u*1.5),int(c[0]); tone=np.median(a[yy-6:yy+6,xx-int(rx*u*.5):xx+int(rx*u*.5)].reshape(-1,3),0); Y=grid(*a.shape[:2])[1]; r=np.ones_like(a)*tone; r*=(.80+.20*sm(c[1]-ry*u,c[1]+ry*u*.9,Y))[...,None]
        a=lay(a,r.astype(np.float32),cv2.GaussianBlur(m/255.,(0,0),2.5).astype(np.float32))
        inn=1 if i==0 else -1; T=np.radians(t); R=lambda dx,dy: c+np.array([dx*np.cos(T)-dy*np.sin(T),dx*np.sin(T)+dy*np.cos(T)])*u
        a=stroke(a,[R(-rx*.92*inn*1,-ry*.25),R(0,ry*1.05),R(rx*.92*inn,ry*.30)],2.6*u*1.6,1.2*u)      # the lids, pressed
        a=stroke(a,[R(-rx*.98*inn,-ry*.75),R(-rx*.2*inn,-ry*.25),R(rx*.7*inn,-ry*.40)],1.0*u,.5*u,(40,44,92),.8)
        a=stroke(a,[R(-rx*.70*inn,ry*1.05),R(0,ry*1.75),R(rx*.8*inn,ry*1.15)],1.0*u,.5*u,(48,60,120),.8)
        for k in (.1,.75): a=stroke(a,[R(-rx*.95*inn,ry*(k-.3)),R(-rx*1.15*inn,ry*(k-.1)),R(-rx*1.36*inn,ry*(k*1.5-.3))],1.0*u,.4*u,(40,44,92),.85)
    return a
def three(n):
    a,al,_,o=cut(n); a=a.astype(np.float32)
    if n=='christian': tooth=a.copy(); calm=calm_mouth(a,o)
    else: calm=a; tooth=mouth(n,a,o)
    sh,sa=drop(n,tooth,al,o,F[n]['drop']); return [(calm,al),(sh,sa),(shut(n,tooth,o),al)],o
