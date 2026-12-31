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

"""Straightens arms and legs into one strip each, from the shoulder to the fist and from the hip to the ankle, with an even
outline: the game bends the strip at the elbow or the knee, so there is no seam."""
import cv2,numpy as np
R=4                                                              # pixels to a game unit
def turn(d):
    """a piece as it will be seen: facing right"""
    i=d['im'].astype(np.float32); x,y=d['o']; j=[list(q) for q in d['j']]; k=d['k']
    if d['w']: i=i[:,::-1]; x=d['w']-x-i.shape[1]/k; j=[[d['w']-a,b] for a,b in j]
    a=i[...,3:]/255; return np.dstack([i[...,:3]*a,a]).copy(),np.array([x,y]),np.array(j,float),k
def rows(d,j,L,t0,t1,W,unit,soft=12):
    """the piece along its bones. j: the joints in the drawing · L: how long each bone is to be · unit: units to a pixel, aside"""
    p,o,_,k=turn(d); j=np.array(j,float); n=int((t1-t0)*R); w=int(W*R); T=(np.arange(n)+.5)/R+t0; C=(np.arange(w)+.5)/R-W/2
    D=[(b-a)/np.hypot(*(b-a)) for a,b in zip(j[:-1],j[1:])]; l=[np.hypot(*(b-a)) for a,b in zip(j[:-1],j[1:])]; P=np.zeros((n,2)); N=np.zeros((n,2)); at=np.cumsum([0]+list(L))
    for i,t in enumerate(T):
        s=min(max(np.searchsorted(at,t,side='right')-1,0),len(L)-1); q=t-at[s]; g=l[s]/L[s]; P[i]=j[s]+D[s]*(q*g if 0<=q<=L[s] else (q/unit if q<0 else l[s]+(q-L[s])/unit)); a=np.arctan2(D[s][1],D[s][0])
        for m in range(1,len(L)):
            a0,a1=np.arctan2(D[m-1][1],D[m-1][0]),np.arctan2(D[m][1],D[m][0]); f=np.clip((t-at[m])/soft*.5+.5,0,1); f=f*f*(3-2*f)
            if abs(t-at[m])<soft: a=a0+(a1-a0)*f
        N[i]=(np.sin(a),-np.cos(a))                              # to the right, looking down
    X=P[:,None,:]+N[:,None,:]*(C/unit)[None,:,None]; X=(X-o)*k-.5; return cv2.remap(p,X[...,0].astype(np.float32),X[...,1].astype(np.float32),cv2.INTER_CUBIC,borderMode=cv2.BORDER_CONSTANT).clip(0,None),T,C
def edges(q,C,least=3):
    """where each row starts and ends, following the run that holds the middle"""
    n,w=q.shape[:2]; a=q[...,3]>.5; m=w//2; l,r=np.full(n,np.nan),np.full(n,np.nan)
    for i in range(n):
        z=np.flatnonzero(a[i])
        if len(z)<least*R: continue
        c=z[np.argmin(abs(z-m))]; u=c
        while u>0 and a[i,max(u-3,0):u].any(): u-=1
        v=c
        while v<w-1 and a[i,v+1:v+4].any(): v+=1
        if v-u>least*R: l[i],r[i]=C[u],C[v]
    return l,r
def blur(x,s):
    """a line, softened"""
    r=int(4*s); k=np.exp(-np.arange(-r,r+1)**2/(2*s*s)); k/=k.sum(); return np.convolve(np.pad(x,r,mode='reflect',reflect_type='odd'),k,'valid')
G=160                                                            # points across a limb, from one side to the other
def unroll(q,T,C,use,least=3,inn=1.0):
    """the cloth of a strip, stretched to its sides, and where they were. use: the rows that show both sides well"""
    l,r=edges(q,C,least); ok=~np.isnan(l)&(T>=use[0])&(T<=use[1]); i=np.arange(len(T)); l=np.interp(i,i[ok],l[ok]); r=np.interp(i,i[ok],r[ok]); s=np.linspace(0,1,G)[None,:]
    xs=((l+inn)[:,None]+(r-l-2*inn)[:,None]*s-C[0])*R; f=cv2.remap(q.astype(np.float32),xs.astype(np.float32),i.astype(np.float32)[:,None].repeat(G,1),cv2.INTER_LINEAR); g=(f[...,3]>.75).astype(np.float32); g[~((T>=use[0]-14)&(T<=use[1]+14))]=0
    col=f[...,:3]/np.maximum(f[...,3:],.02); out=np.zeros_like(col); w=np.zeros(g.shape,np.float32)
    for k in (60,24,9): b=cv2.GaussianBlur(col*g[...,None],(0,0),k); n=cv2.GaussianBlur(g,(0,0),k); a=np.clip(n*5,0,1)[...,None]; out=out*(1-a)+b/np.maximum(n,1e-4)[...,None]*a
    g=cv2.erode(g,np.ones((3,3))); k=np.minimum(cv2.GaussianBlur(g,(0,0),1.5)*1.6-.6,1).clip(0,1)[...,None]; return col*k+out*(1-k),l,r
def even(v,s,keep):
    """an even line that keeps a little of the folds"""
    g=blur(v,s*R); return g+keep*(blur(np.clip(v,g-3,g+3),1.0*R)-g)
def roll(col,l,r,T,W,ink=1.35,pen=(12,9,11),a=None,b=None,shade=.16):
    """and back to a strip, with new sides, a pen line and a little shadow on them"""
    w=int(W*R); C=(np.arange(w)+.5)/R-W/2; n=len(T); c=C[None,:].repeat(n,0); L,Q=l[:,None],r[:,None]; u=(c-L)/np.maximum(Q-L,.1)*(G-1); f=cv2.remap(col.astype(np.float32),u.astype(np.float32),np.arange(n,dtype=np.float32)[:,None].repeat(w,1),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
    d=np.minimum(c-L,Q-c); al=np.clip(d*R+.5,0,1); t=T[:,None]; on=np.ones((n,1)); 
    if a is not None: on=on*np.clip((t-a)/6,0,1)
    if b is not None: on=on*np.clip((b-t)/3,0,1)
    f=f*(1-shade*np.clip(1-d/6,0,1)[...,None]); p=(np.clip((ink-d)*R*.8+.5,0,1)*on)[...,None]; f=f*(1-p)+np.array(pen)*p; return np.dstack([f*al[...,None],al]).astype(np.float32)
def hemmed(s,T,l,r,hem,W,round_=2.5):
    """ends a sleeve with a line"""
    x=(np.arange(s.shape[1])+.5)/R-W/2; m=(l+r)/2; e=hem+round_*(1-((x[None,:]-m[:,None])/np.maximum(r-m,1)[:,None])**2).clip(-.3,1); d=e-T[:,None]; s=s*np.clip(d*R+.5,0,1)[...,None]; p=np.clip((1.5-d)*R*.7+.5,0,1)[...,None]*s[...,3:]; s[...,:3]=s[...,:3]*(1-p)+np.array([12,9,11])*p; return s
def over(a,b): return b+a*(1-b[...,3:])
def tone(col,dark,mid,light,lo=None,hi=None):
    """the same folds in another colour"""
    v=col.max(2); lo,hi=np.percentile(v,3) if lo is None else lo,np.percentile(v,97) if hi is None else hi; x=np.clip((v-lo)/(hi-lo),0,1)[...,None]; d,m,h=[np.array(c,float) for c in (dark,mid,light)]; return np.where(x<.5,d+(m-d)*x*2,m+(h-m)*(x*2-1))
def smoothstep(a,b,x):
    t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
UP,FORE,HAND,TOP=62,50,40,14                                     # the bones of an arm, in game units, and what is past each end
def arm(up,fore,unit,W=60,upuse=(6,54),foruse=(6,46),hand=None,cloth=None,skin=None,scale=1.):
    """shoulder, elbow and fist in one. up, fore: the pieces · cloth: (upper, fore) painted from other pieces · skin: the bare arm under a short sleeve"""
    T0,T1=-TOP,UP+FORE+HAND; n=int((T1-T0)*R); T=(np.arange(n)+.5)/R+T0
    def get(d,L,off,use,j=None):
        j=turn(d)[2] if j is None else j; q,t,C=rows(d,j[:2],[L],T0-off,T1-off,W,d.get('unit',unit)*scale); c,l,r=unroll(q,t,C,use,inn=1.6); return q,c,l,r
    qu,cu,lu,ru=get(up,UP,0,upuse); qf,cf,lf,rf=get(fore,FORE,UP,foruse)
    if skin is not None: cu,cf=skin(cu),skin(cf)
    if cloth: cu,cf=cloth(T,cu,cf)
    k=smoothstep(UP-7,UP+7,T); mid=lambda a,b: a*(1-k)+b*k; l,r=mid(lu,lf),mid(ru,rf); l=np.where(T<UP+8,even(l,7,.25),even(l,3,.75)); r=np.where(T<UP+8,even(r,7,.25),even(r,3,.75)); l,r=blur(l,1.5*R),blur(r,1.5*R)
    cap=np.sqrt(np.clip(1-(np.clip(4-T,0,None)/(TOP+3))**2,0,1)); m=(l+r)/2; l,r=m+(l-m)*cap,m+(r-m)*cap      # a round shoulder
    col=cu*(1-k[:,None,None])+cf*k[:,None,None]; s=roll(col,l,r,T,W,a=-2); h=smoothstep(UP+FORE-7 if hand is None else hand,UP+FORE-3 if hand is None else hand+4,T)[:,None,None]; q=qf.astype(np.float32); return s*(1-h)+q*h,T
def sleeve(s,T,up,unit,W,use,hem,scale=1.,wide=1.):
    """a short sleeve over a bare arm, down to its hem"""
    q,t,C=rows(up,turn(up)[2][:2],[UP],T[0]-.5/R,T[-1]+.5/R,W,unit*scale); q=q[:len(T)]; c,l,r=unroll(q,T,C,use); g_=(T>use[0])&(T<use[1]); f_=(.94+.12*np.clip(T/hem,0,1))*wide; l,r=(np.median(l[g_])*.6+even(l,9,.2)*.4)*f_,(np.median(r[g_])*.6+even(r,9,.2)*.4)*f_; cap=np.sqrt(np.clip(1-(np.clip(4-T,0,None)/(TOP+3))**2,0,1)); m=(l+r)/2; l,r=m+(l-m)*cap,m+(r-m)*cap; z=roll(c,l,r,T,W,a=-2)
    x=(np.arange(z.shape[1])+.5)/R-W/2; m=(l+r)/2; e=hem+3*(1-((x[None,:]-m[:,None])/np.maximum(r-m,1)[:,None])**2).clip(-.3,1); d=e-T[:,None]; z*=np.clip(d*R+.5,0,1)[...,None]; p=np.clip((1.5-d)*R*.7+.5,0,1)[...,None]*z[...,3:]; z[...,:3]=z[...,:3]*(1-p)+np.array([12,9,11])*p
    return over(s*smoothstep(hem-9,hem-6,T)[:,None,None],z)
THIGH,SHIN=76,74
def leg(d,unit,W=68,paint=None,use=(16,None),hem=144,boot=None,bunit=None,round_=2.5,scale=1.,buse=None,keep=.55):
    """from the hip to the ankle. hem: where the trousers end · boot: the piece whose shaft goes under them"""
    T0,T1=-26,THIGH+SHIN+8; n=int((T1-T0)*R); T=(np.arange(n)+.5)/R+T0; j=turn(d)[2]; q,t,C=rows(d,j[:3],[THIGH,SHIN],T0,T1+20,W,unit*scale); l,r=edges(q,C); end=t[np.flatnonzero(~np.isnan(l))[-1]]
    c,l,r=unroll(q,t,C,(use[0],end-3 if use[1] is None else use[1]),inn=1.8); src=np.where(T<THIGH,T,THIGH+(T-THIGH)*(end-2-THIGH)/(hem-THIGH)); y=((src-t[0])*R).astype(np.float32)
    if paint: c=paint(c)
    c=cv2.remap(c.astype(np.float32),np.arange(G,dtype=np.float32)[None,:].repeat(n,0),y[:,None].repeat(G,1),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); l,r=np.interp(src,t,l),np.interp(src,t,r); l,r=even(l,6,keep),even(r,6,keep); cap=np.sqrt(np.clip(1-(np.clip(-T,0,None)/25.)**2,0,1)); m=(l+r)/2; l,r=m+(l-m)*cap,m+(r-m)*cap; e=np.interp(hem-3,T,(l+r)/2)*smoothstep(THIGH-10,hem-20,T) if boot is None else 0.; l,r=l-e,r-e; s=roll(c,l,r,T,W)
    x=(np.arange(s.shape[1])+.5)/R-W/2; m=(l+r)/2; e=hem+round_*(1-((x[None,:]-m[:,None])/np.maximum(r-m,1)[:,None])**2).clip(-1,1); g=e-T[:,None]; s*=np.clip(g*R+.5,0,1)[...,None]; p=np.clip((1.5-g)*R*.7+.5,0,1)[...,None]*s[...,3:]; s[...,:3]=s[...,:3]*(1-p)+np.array([12,9,11])*p
    if boot is not None:
        q,t,C=rows(boot,turn(boot)[2][:2],[SHIN],T0-THIGH,T1-THIGH,W,bunit); c,l,r=unroll(q,t,C,buse); l,r=even(l,4,.6),even(r,4,.6); A=THIGH+SHIN; e=np.interp(A,T,(l+r)/2)*smoothstep(hem-6,A,T); l,r=l-e,r-e; rr=np.interp(A,T,(r-l)/2); cap=np.sqrt(np.clip(1-(np.clip(T-A,0,None)/7.)**2,0,1)); l,r=l*cap,r*cap; z=roll(c,l,r,T,W); z*=((T>THIGH+4)&(T<A+7))[:,None,None]; s=over(z,s)
    return s,T
