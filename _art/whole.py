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

"""The seven fighters, piece by piece, ready for the game: whole arms and legs, mended torsos, boots that do not bend."""
import cv2,numpy as np,limbs as Z
from functools import lru_cache
from parts import quilt
from trunk import *
D=.2026; W=60; RAW={}                                             # units to a pixel of deivid.jpg; how wide an arm's strip is
@lru_cache(None)
def load(n):
    """the pieces as they were cut: name -> dict(im, o: its corner, k: pixels to a unit of its own drawing, w: that drawing's width if it is to be turned, j: joints), how many units a pixel is, and the rig"""
    if n=='deivid': import deivid as M; PC,w,flip,rig,u={p:dict(im=i,o=o,k=1.,w=M.W,j=M.J[p.split('.')[0]]) for p,(i,o) in M.PC.items()},M.W,True,M.RIG,D
    else:
        if n=='caos': import boss as M
        else: import band as M
        b,rig=getattr(M,n)(); RAW[n]=b.A; PC,w,flip=b.PC,b.W,b.flip; t=PC['torso']['j']; u=124/np.hypot(t[0][0]-t[2][0],t[0][1]-t[2][1])
    return PC,u,{k:((w-v[0],v[1]) if isinstance(v,tuple) and flip else v) for k,v in rig.items()}
def bgra(c,a): return np.dstack([c,a*255]).clip(0,255).astype(np.uint8)
def rigid(c,a,o,j,k=1.,unit=None):
    ys,xs=np.where(a>.02); x0,y0,x1,y1=xs.min(),ys.min(),xs.max()+1,ys.max()+1; d=dict(im=bgra(c,a)[y0:y1,x0:x1],o=(o[0]+x0/k,o[1]+y0/k),k=k,w=None,j=[list(q) for q in j]); 
    if unit: d['unit']=unit
    return d
def strip(q,T,joints):
    a=q[...,3:]; c=np.where(a>.01,q[...,:3]/np.maximum(a,.01),0); xs=np.where((a[...,0]>.02).any(0))[0]; w=q.shape[1]; m=max(w/2-xs.min(),xs.max()+1-w/2); x0=int(w/2-m); ys=np.where((a[...,0]>.02).any(1))[0]; y0,y1=ys.min(),ys.max()+1
    return dict(im=bgra(c,a[...,0])[y0:y1,x0:w-x0],o=(-(w/2-x0)/Z.R,T[0]-.5/Z.R+y0/Z.R),k=float(Z.R),w=None,j=[[0,0]]+[[0,t] for t in joints],limb=1)
AX=((246,107),(222,385))
def tones(n):
    """the dark, the middle and the light of a jacket"""
    P,u,_=load(n); c,a,j,o,k=straight(P['torso']); h=harm(RAW[n],c,a,o,P['torso']['w'] is not None); i=c.astype(int); m=(a>.9)&~cv2.dilate(h.astype(np.uint8),np.ones((15,15))).astype(bool)
    if n=='misael': m&=(i[...,0]-i[...,2]>12)
    else: m&=(i.max(2)<110)
    v=c[m]; q=np.argsort(v.max(1)); t=[np.median(v[q[int(len(q)*x):int(len(q)*y)]],0) for x,y in ((.02,.10),(.42,.58),(.88,.97))]; return t
def donor(tones):
    """the good half of Eduardo's, in another colour"""
    P,u,_=load('eduardo'); c,a,*_=straight(P['torso']); sq=half(c,a,AX); return Z.tone(sq,*tones)
def sleeves(T,tones,W=W):
    """a whole sleeve from two good ones, in another colour"""
    f=lambda d,uu,L,off,use: Z.unroll(*Z.rows(d,Z.turn(d)[2][:2],[L],T[0]-.5/Z.R-off,T[-1]+.5/Z.R-off,W,uu),use,inn=1.6)[0][:len(T)]
    E,ue,_=load('eduardo'); A,ua,_=load('daniel'); return Z.tone(f(E['sleeve'],ue,Z.UP,0,(6,54)),*tones),Z.tone(f(A['rear'],ua,Z.FORE,Z.UP,(4,46)),*tones)
def mend(n,P):
    """the torso, without the fists that were in front of it"""
    c,a,j,o,k=straight(P['torso'])
    if n=='deivid':
        m=np.zeros(a.shape,np.uint8); cv2.fillPoly(m,[np.array([(150,556),(230,570),(310,577),(380,564),(425,526),(436,556),(388,586),(310,600),(230,598),(152,586)])],1); m=cv2.dilate(((c.max(2)>58)&(m>0)).astype(np.uint8),np.ones((5,5))); c,a2=lined(c,a,.6); c=c.clip(0,255).astype(np.uint8); a=a2; return sparks(cv2.inpaint(c,m,5,cv2.INPAINT_TELEA),a,lambda b,g,r:(g-r>9)&(g>40)),a,j,o
    h=harm(RAW[n],c,a,o,P['torso']['w'] is not None); h=cv2.dilate(h.astype(np.uint8),np.ones((7,7)))>0
    if n=='eduardo': c=calm(c,.55); c=clone(c.astype(np.uint8),a,lay(half(c,a,AX),c.shape,a,AX,(107,385)),h); a=trim(a,[(118,0),(78,12),(52,46),(46,110),(36,180),(22,280),(24,340),(38,376),(84,400),(170,418),(250,414),(372,380),(372,0)])
    if n=='daniel': ax=((226,95),(208,400)); c=calm(c,.6); c=clone(c.astype(np.uint8),a,lay(donor(tones('daniel')),c.shape,a,ax,(80,400)),h)
    if n=='misael':
        ax=((262,205),(268,560)); d=donor(tones('misael')); l=lay(d,c.shape,a,ax,(150,560)); r=lay(d,c.shape,a,ax,(150,560),False); X=np.mgrid[0:c.shape[0],0:c.shape[1]][1][...,None]; c=clone(c,a,np.where(X<264,l,r),h); a=trim(a,[(0,0),(347,0),(350,146),(384,152),(396,196),(380,262),(352,335),(360,480),(380,585),(0,585)])
    if n=='christian':
        ax=((146,50),(158,330)); s=half(c,a,ax,(20,330)); l=lay(s,c.shape,a,ax,(20,330)); Y,X=np.mgrid[0:c.shape[0],0:c.shape[1]]; xc=146+(Y-50)*12/280.; k=np.clip((xc-X)/8+.5,0,1)*np.clip((318-Y)/10.,0,1); k=(cv2.GaussianBlur(k.astype(np.float32),(0,0),1))[...,None]; c=c*(1-k)+l*k; c=sparks(calm(c,.35),a,lambda b,g,r:(r-b>85)&(r>120))
    if n=='nikolas':
        v=np.roll(spread(c,a),-184,0); c=clone(c,a,v,h); c=sparks(c,a,lambda b,g,r:(r-b>34)&(r>80),3)
    c=inked(c,a,3.2); return (*lined(c,a),j,o)
def hips(n,P,u):
    """twice: soft, over the legs, and whole, behind them"""
    c,a,j,o,k=straight(P['hips']); cx=j[0][0]-o[0]; y0=j[0][1]-o[1]; Y,X=np.mgrid[0:c.shape[0],0:c.shape[1]]; dx,dy=np.abs(X-cx)*u,(Y-y0)*u
    if n=='christian': return (calm(c,.72,.95),a,j,o),None
    c=sparks(calm(c,.6 if n!='deivid' else 0.),a); d1=np.hypot(np.maximum(dx-20,0),np.maximum(dy,0)); top=np.clip((40+np.minimum((Y-y0)*u,0)*.3-dx)/2+.5,0,1); solid=np.clip((21-d1)/1.2+.5,0,1)*top; s=np.clip((20-d1)/8,0,1)*top
    if n=='eduardo': q=np.zeros(a.shape,np.uint8); cv2.fillPoly(q,[np.array([(188,46),(226,46),(225,200),(186,274),(170,268),(196,196)])],1); s=np.maximum(s,cv2.GaussianBlur(q.astype(np.float32),(0,0),2))
    b=a*solid.astype(np.float32); return (c,a*s.astype(np.float32),j,o),(inked(c,b,1.2*k/u),b,j,o)
def fist(i,h=190):
    """Eduardo's, without the knife he was holding"""
    i=i.copy(); q=i[-h:]; P=lambda *v:cv2.fillPoly(np.zeros(q.shape[:2],np.uint8),[np.array(v)],1); c=q[...,:3].copy(); a=(q[...,3]/255.).astype(np.float32); f=spread(c,a,5).clip(0,255).astype(np.uint8)
    f=cv2.inpaint(f,P((30,34),(50,34),(53,72),(50,96),(30,94)),7,cv2.INPAINT_TELEA); f=cv2.inpaint(f,P((36,150),(51,157),(70,172),(68,190),(36,190)),7,cv2.INPAINT_TELEA)
    m=trim(np.ones_like(a),[(42,-9),(41,30),(38,60),(37,92),(41,118),(48,146),(57,166),(70,178),(88,179),(108,175),(122,173),(136,164),(147,150),(150,132),(146,112),(140,90),(137,68),(132,46),(131,30),(137,-9)],2.); k=np.clip((np.mgrid[0:h,0:9][0][:,:1]-22)/10.,0,1); m=a*(1-k)+m*k; g=inked(f,m,4.6); f=q[...,:3]*(1-k[...,None])+g*k[...,None]; i[-h:]=bgra(f,m); return i
SIZE=1.12
def foot(n,P,u):
    """the boot from the ankle down; it turns with the foot and never bends: over the ankle it is round, so it fits at any angle"""
    d=P['boot']; c,a,j,o,k=straight(d); uu=d.get('unit',u); an=(j[1]-o)*k; to=(j[2]-o)*k; f=(to-an)/np.hypot(*(to-an)); Y,X=np.mgrid[0:c.shape[0],0:c.shape[1]]; q=uu/k; fwd=((X-an[0])*f[0]+(Y-an[1])*f[1])*q; up=((X-an[0])*f[1]-(Y-an[1])*f[0])*q
    H=dict(misael=5,daniel=5,deivid=4,eduardo=3,christian=3,nikolas=3)[n]; row=(np.abs(up-H)<1)&(a>.5); lo,hi=fwd[row].min(),fwd[row].max(); hi=min(hi,lo+26); m=(lo+hi)/2; r=(hi-lo)/2; dome=np.clip((r-np.hypot(fwd-m,up-H))/q/1.5+.5,0,1); s=np.where(up<H,1,dome); a=a*s.astype(np.float32)
    c=calm(c,.5) if n in('eduardo','nikolas','christian') else c; c=inked(c,a,1.3*k/uu); at=an+(f*m+np.array([f[1],-f[0]])*H)/q; g=rigid(c,a,o,[o+at/k,o+(at+f*40/(uu*SIZE)*k)/k],k,uu*SIZE); return g
# where each arm hangs from, in game units from the neck: well inside the torso, so that no shoulder floats
SHOULDERS=dict(misael=((25,11),(-49,5)),christian=((38,10),(-42,10)),daniel=((24,6),(-57,6)),eduardo=((23,4),(-58,4)),nikolas=((24,13),(-40,13)),deivid=((29,9),(-54,6)))
def make(n):
    """all of a fighter"""
    if n=='caos': return caos()
    P,u,rig=load(n); Q={p:d for p,d in P.items() if p.startswith('head')}; cl=lambda k:(lambda c:calm(specks(sparks(c,np.ones(c.shape[:2])),np.ones(c.shape[:2])) if n!='christian' else sparks(c,np.ones(c.shape[:2])),k))
    c,a,j,o=mend(n,P); Q['torso']=rigid(c,a,o,j); h,seat=hips(n,P,u); Q['hips']=rigid(h[0],h[1],h[3],h[2])
    if seat: Q['seat']=rigid(seat[0],seat[1],seat[3],seat[2])
    Q['foot']=foot(n,P,u)
    if n=='misael':
        def cloth(T,cu,cf): x,y=sleeves(T,tones('misael')); k=Z.smoothstep(Z.UP+44,Z.UP+46,T)[:,None,None]; return x,y*(1-k)+cf*k
        d=dict(P['rear']); i=d['im'].copy(); z=i[...,:3].astype(int); blue=(z[...,0]-z[...,2]>18)&(z[...,0]>30); i[...,3]=np.where(cv2.dilate(blue.astype(np.uint8),np.ones((5,5)))>0,0,i[...,3]); d['im']=i; whole=P['rear']
        s,T=Z.arm(P['sleeve'],whole,u,cloth=cloth,hand=Z.UP+44); q,t,C=Z.rows(d,Z.turn(d)[2][:2],[Z.FORE],T[0]-.5/4-Z.UP,T[-1]+.5/4-Z.UP,W,u); k=Z.smoothstep(Z.UP+44,Z.UP+46,T)[:,None,None]; m=cv2.morphologyEx((q[:len(T),:,3]>.5).astype(np.uint8),cv2.MORPH_OPEN,np.ones((9,9))); hand=q[:len(T)]*cv2.dilate(m,np.ones((5,5)))[...,None]; e=Z.edges(s,(np.arange(s.shape[1])+.5)/Z.R-W/2); l,r=[np.interp(T,T[(T>20)&(T<Z.UP+42)],v[(T>20)&(T<Z.UP+42)]) for v in e]; s=Z.over(hand,Z.hemmed(s,T,l,r,Z.UP+46,W)); leg=Z.leg(P['leg'],u,paint=cl(.7),hem=145)[0]
    if n=='christian': s,T=Z.arm(P['elbow'],P['rear'],u,upuse=(10,54)); leg=Z.leg(P['leg'],u,hem=146,round_=1,keep=.8,paint=cl(.6))[0]
    if n=='daniel': s,T=Z.arm(P['sleeve'],P['rear'],u,skin=lambda c:calm(c,.35)); leg=Z.leg(P['leg'],u,paint=cl(.7),hem=145)[0]
    if n=='eduardo': s,T=Z.arm(P['sleeve'],P['rear'],u); m=(s[...,3]>.5).astype(np.uint8); g=cv2.dilate(cv2.morphologyEx(m,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(25,25))),np.ones((3,3))); f=T[:,None]>Z.UP+Z.FORE-10; s=np.where((f&(g==0))[...,None],0,s); leg=Z.leg(P['leg'],u,hem=108,boot=P['boot'],bunit=u,buse=(36,66),paint=cl(.6))[0]
    if n=='nikolas': s,T=Z.arm(P['elbow'],P['rear'],u,upuse=(38,56)); s=Z.sleeve(s,T,P['sleeve'],u,W,(0,26),36,wide=1.02); leg=Z.leg(P['leg'],u,paint=cl(.7),hem=145)[0]
    if n=='deivid':
        s,T=Z.arm(P['elbow'],P['rear'],u,upuse=(44,58)); s=Z.sleeve(s,T,P['sleeve'],u,W,(4,34),42); b,T=Z.arm(P['elbow'],P['lead'],u,upuse=(44,58)); b=Z.sleeve(b,T,P['sleeve'],u,W,(4,34),42); Q['arm2']=strip(b,T,[Z.UP,Z.UP+Z.FORE]); leg=Z.leg(P['leg'],u,hem=120,boot=P['boot'],bunit=u,buse=(40,66),paint=lambda c:sparks(c,np.ones(c.shape[:2]),lambda b,g,r:(g-r>8)&(g>40)|(r-b>62)&(r>95)))[0]
    Q['arm']=strip(s,T,[Z.UP,Z.UP+Z.FORE]); n_=leg.shape[0]; Q['leg']=strip(leg,(np.arange(n_)+.5)/Z.R-26,[Z.THIGH,Z.THIGH+Z.SHIN])
    if n=='eduardo': Q['arm']['im']=fist(Q['arm']['im'])
    if n=='christian': Q['guard']=dict(P['sleeve'])
    (x0,y0),(x1,y1)=[[round(v,1) for v in np.array(Q['torso']['j'][i],float)] for i in (0,2)]; f=124/np.hypot(x0-x1,y0-y1); rig=dict(rig,**{k:[round(x1+v[0]/f,1),round(y1+v[1]/f,1)] for k,v in zip(('lead','rear'),SHOULDERS[n])}); rig=dict(rig,bone=dict(arm=Z.UP,fore=Z.FORE,thigh=Z.THIGH,shin=Z.SHIN)); return Q,rig
AWAY=dict(rear=[[(58,58),(88,52),(91,60),(72,80)],[(95,44),(118,40),(98,63)],[(34,152),(43,146),(43,160)],[(215,286),(233,253),(256,262),(256,307),(224,303)],[(20,240),(38,240),(56,275),(60,320),(62,360),(64,402),(40,402),(20,300)],[(58,546),(76,553),(98,585),(112,593),(182,591),(182,604),(58,604)],[(190,563),(200,553),(218,553),(228,573),(205,573)]],
    lead=[[(243,-5),(253,-5),(259,20),(255,34),(246,31)],[(296,84),(308,78),(308,131),(298,131)],[(290,66),(297,72),(290,76)],[(289,226),(320,226),(320,336),(287,336),(292,300),(286,270)],[(240,487),(251,460),(258,453),(251,479)],[(212,430),(216,412),(221,410),(220,428)]])
def wood(d,name='',bare=True):
    """the bark without the fire that licks it or the sky behind it"""
    i=d['im'].copy(); c=i[...,:3].astype(int); b,g,r=c[...,0],c[...,1],c[...,2]; v=c.max(2); a=i[...,3]>8; m=np.zeros(a.shape,np.uint8)
    for q in AWAY.get(name,[]): cv2.fillPoly(m,[np.array(q)],1)
    sky=cv2.morphologyEx(((b>r+4)&(v>80)&a).astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3))); m|=cv2.dilate(sky,np.ones((5,5)))
    if name=='torso': X=np.zeros_like(m); X[110:147,164:243]=1; m|=cv2.dilate(((v>105)&(r-b<48)&(X>0)&a).astype(np.uint8),np.ones((5,5)))*X
    al=np.where(m>0,0,i[...,3]); q,l,st,_=cv2.connectedComponentsWithStats((al>120).astype(np.uint8)); keep=1+np.argmax(st[1:,4]); al=np.where(cv2.dilate((l==keep).astype(np.uint8),np.ones((3,3)))>0,al,0); c=i[...,:3]
    if bare:
        fire=(((r>128)&(r-b>88))|((r-b>118)))&(al>8); fire=cv2.morphologyEx(fire.astype(np.uint8),cv2.MORPH_OPEN,np.ones((2,2))); fire=(cv2.dilate(fire,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(15,15)))>0)&(al>8); c=quilt(c,fire,al>200,9); k=cv2.GaussianBlur(fire.astype(np.float32),(0,0),1.2)[...,None]; c=(i[...,:3]*(1-k)+c*k).astype(np.uint8)
    return dict(d,im=np.dstack([c,al]))
def mirror(c,t0,t):
    """what is missing above t, turned over from what is below"""
    c=c.copy(); m=int((t-t0)*Z.R); c[:m]=c[2*m-1:m-1:-1]; return c
def caos():
    """the boss: bark, claws and roots"""
    P,u,rig=load('caos'); B=rig['bone']; Z.UP,Z.FORE,Z.THIGH,Z.SHIN=B['arm'],B['fore'],B['thigh'],B['shin']; Q={p:d for p,d in P.items() if p.startswith('head')}; Q['torso']=wood(P['torso'],'torso',False); W2={p:wood(P[p],p) for p in ('rear','lead','leg','boot')}
    def limb(hand,w=150,cut=None):
        d=hand; q,t,C=Z.rows(d,Z.turn(d)[2][:2],[Z.FORE],-Z.TOP-Z.UP,Z.FORE+Z.HAND+44,w,u); T=t+Z.UP; a=q[...,3:]; c=np.where(a>.02,q[...,:3]/np.maximum(a,.02),0); al=a[...,0]*np.clip((T-(Z.UP-15))/2,0,1)[:,None]; m=np.abs(C)[None,:]; e=Z.UP-15+16*(1-np.sqrt(np.clip(1-(m/24.)**2,0,1))); al=al*np.where(T[:,None]<Z.UP+3,np.clip((T[:,None]-e)*Z.R*.6+.5,0,1),1); al=al.astype(np.float32); c=inked(c,al,1.7*Z.R); f=np.dstack([c*al[...,None],al])
        s,T2=Z.arm(P['sleeve'],P['rear'],u,W=w,upuse=(12,46),cloth=lambda t,x,y:(mirror(x,-Z.TOP,2),y)); s=np.pad(s,((0,max(0,len(T)-len(s))),(0,0),(0,0)))[:len(T)]; s=s*np.clip((Z.UP+4-T)/3,0,1)[:,None,None]; return strip(Z.over(s,f),T,[Z.UP,Z.UP+Z.FORE])
    Q['arm']=limb(W2['rear']); Q['arm2']=limb(W2['lead'])
    n=int((26+Z.THIGH+Z.SHIN+8)*Z.R); T=(np.arange(n)+.5)/Z.R-26
    d=W2['rear']; f=lambda T0,n:Z.unroll(*Z.rows(d,Z.turn(d)[2][:2],[Z.FORE],T0,T0+n/Z.R,60,u),(8,40),inn=2)[0][:n]
    def bark(c):                                                 # below the knee, the bark of the arms: the fire had eaten it
        t=np.arange(len(c))/Z.R-26; c=mirror(c,-26,6); k=Z.smoothstep(Z.THIGH+12,Z.THIGH+30,t)[:,None,None]; return c*(1-k)+f(-26-Z.THIGH-14,len(c))*.86*k
    l,_=Z.leg(W2['leg'],u,W=100,paint=bark,hem=Z.THIGH+Z.SHIN+3,keep=.9); Q['leg']=strip(l,(np.arange(l.shape[0])+.5)/Z.R-26,[Z.THIGH,Z.THIGH+Z.SHIN])
    c,a,j,o,k=straight(wood(P['hips'],'hips',False)); cx=705-o[0]; y0=1060-o[1]; Y,X=np.mgrid[0:c.shape[0],0:c.shape[1]]; dx,dy=np.abs(X-cx)*u,(Y-y0)*u; d1=np.hypot(np.maximum(dx-22,0),np.maximum(dy+8,0)); b=a*np.clip((40-d1)/1.2+.5,0,1).astype(np.float32); Q['seat']=rigid(inked(c,b,1.6/u),b,o,j); h=a*np.clip((38-d1)/12,0,1).astype(np.float32); Q['hips']=rigid(c,h,o,j)
    i=W2['boot']['im']; m=np.zeros(i.shape[:2],np.uint8); cv2.fillPoly(m,[np.array([(-9,30),(20,24),(100,18),(134,40),(141,70),(136,104),(146,146),(182,168),(230,212),(222,224),(150,222),(196,258),(170,282),(60,282),(-9,230)])],255); q=np.dstack([i[...,:3],np.minimum(i[...,3],m)]).transpose(1,0,2).copy(); c,a=q[...,:3],q[...,3]/255.; Y,X=np.mgrid[0:a.shape[0],0:a.shape[1]]; a=(a*np.clip((52-np.hypot(np.minimum(X-62,0),np.minimum(Y-52,0)))/1.5+.5,0,1)).astype(np.float32); a=cv2.GaussianBlur(a,(0,0),1.2); a=np.clip((a-.35)/.3,0,1); uu=u*1.2; Q['foot']=rigid(inked(c,a,1.6/uu),a,(0,0),[(74,92),(74+40/uu,92)],1.,uu)
    rig={k:v for k,v in rig.items() if k!='bare'}; rig['bone']=dict(rig['bone'],sole=32); return Q,rig
