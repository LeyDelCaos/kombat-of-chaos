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

"""Shoes, drawn from the ground up: the sole's outline, closed over the foot ring by ring"""
import numpy as np
from human import *
from cloth import subdivide,normals
# half the plan of a shoe, from the toe round to the heel: (ahead of the ankle, to the outside, to the inside), in metres
PLAN=np.array([(.205,0,0),(.198,.022,.026),(.178,.040,.040),(.145,.051,.044),(.105,.053,.040),(.060,.046,.034),(.015,.041,.034),(-.030,.041,.037),(-.060,.032,.030),(-.075,.014,.014),(-.077,0,0)])
def closed(P,n):
    """an even, smooth, closed line through the points"""
    P=np.asarray(P,float); m=len(P); t=np.linspace(0,m,n,endpoint=False); i=t.astype(int); f=(t-i)[:,None]; p=lambda k: P[(i+k)%m]
    return .5*(2*p(0)+(p(1)-p(-1))*f+(2*p(-1)-5*p(0)+4*p(1)-p(2))*f**2+(3*p(0)-p(-1)-3*p(1)+p(2))*f**3)
def even(P,n):
    P=closed(P,600); d=np.r_[0,np.cumsum(np.linalg.norm(np.roll(P,-1,0)-P,axis=1))]; s=np.linspace(0,d[-1],n,endpoint=False); Q=np.vstack([P,P[:1]]); return np.c_[np.interp(s,d,Q[:,0]),np.interp(s,d,Q[:,1])]
def spline(keys,x):
    k=np.asarray(keys,float); t=np.linspace(0,1,len(k)); i=np.clip((x*(len(k)-1)).astype(int),0,len(k)-2); f=x*(len(k)-1)-i; g=lambda j: k[np.clip(i+j,0,len(k)-1)]
    return .5*(2*g(0)+(g(1)-g(-1))*f+(2*g(-1)-5*g(0)+4*g(1)-g(2))*f**2+(3*g(0)-g(-1)-3*g(1)+g(2))*f**3)
def shoe(kind,N=64):
    """in the foot's own space: x ahead, y up, z to the outside. Returns pieces: (name, points, faces)"""
    boot=kind=='boot'; S=even([(a,o) for a,o,_ in PLAN]+[(a,-i) for a,_,i in PLAN[-2:0:-1]],N)
    th=np.arctan2(S[:,1]*1.6,S[:,0]-.02); front=np.clip(np.cos(th),0,1)**.8*np.clip((S[:,0]-.02)/.12,0,1)
    top=.200 if boot else .098; back=.200 if boot else .112; A=np.c_[-.012+(.060 if boot else .050)*np.cos(th),(.054 if boot else .043)*np.sin(th)]
    fa=[0,-.02,.03,.16,.40,.66,.90,1.] ; fy=[.022,.040,.056,.068,.080,.098,.120 if boot else .108,top+.006]
    ba=[0,-.03,.02,.12,.32,.62,.88,1.] ; by=[.022,.036,.052,.066,.082,.100,.130 if boot else .108,back]
    if boot: fa=[0,-.02,.03,.18,.50,.86,1.,1.]; fy=[.024,.044,.064,.078,.098,.128,.165,.200]; ba=[0,-.03,.02,.14,.42,.78,.95,1.]; by=[.024,.042,.062,.082,.108,.138,.168,.200]
    M=22; V=[]
    for u in np.linspace(0,1,M):
        U=np.full(N,u); a=spline(fa,U)*front+spline(ba,U)*(1-front); y=spline(fy,U)*front+spline(by,U)*(1-front); p=S*(1-a)[:,None]+A*a[:,None]; V.append(np.c_[p[:,0],y,p[:,1]])
    for d,o in ((-.004,.004),(-.02,.010)): q=V[M-1].copy(); c=q.mean(0); r=q-c; r[:,1]=0; r/=np.linalg.norm(r,axis=1,keepdims=True); q=q-r*o; q[:,1]+=d; V.append(q)
    grid=lambda R: [(i*N+j,i*N+(j+1)%N,(i+1)*N+(j+1)%N,(i+1)*N+j) for i in range(R-1) for j in range(N)]
    up=np.vstack(V); F=grid(len(V)); out=[]
    # the toe cap: the front of the lower rings
    cap=[]; body=[]
    for k,q in enumerate(F): i,j=divmod(k,N); (cap if (kind=='canvas' and i<9 and min(S[j,0],S[(j+1)%N,0])>.118) else body).append(q)
    out.append(('upper',up,body));
    if cap: out.append(('cap',up,cap))
    def band(g,lo,hi,toe=.010):
        R=[]; lift=toe*np.clip((S[:,0]-.10)/.10,0,1)**2
        for o,y in ((g-.012,lo),(g,lo+.002),(g+.001,(lo+hi)/2),(g,hi-.002),(g-.012,hi)):
            n=S-S.mean(0); n/=np.linalg.norm(n,axis=1,keepdims=True); p=S+n*o; R.append(np.c_[p[:,0],y+lift*(1 if y<hi-.003 else .6),p[:,1]])
        return np.vstack(R),grid(5)
    v,f=band(.0065,0,.010);
    R=v[:N]; c=len(v); v=np.vstack([v,R.mean(0)]); f=f+[((j+1)%N,j,c) for j in range(N)]; out.append(('outsole',v,f))
    v,f=band(.0055,.0095,.034 if not boot else .028); out.append(('midsole',v,f))
    # laces across the instep
    def tube(P,r,k=6):
        P=np.asarray(P); V=[];
        for i in range(len(P)):
            d=n_(P[min(i+1,len(P)-1)]-P[max(i-1,0)]); a=n_(np.cross(d,[0,0,1.] if abs(d[2])<.9 else [0,1.,0])); b=np.cross(d,a); rr=r*(.5 if i in(0,len(P)-1) else 1)
            V+=[P[i]+(a*np.cos(t)+b*np.sin(t))*rr for t in np.arange(k)/k*2*np.pi]
        return np.array(V),[(i*k+j,i*k+(j+1)%k,(i+1)*k+(j+1)%k,(i+1)*k+j) for i in range(len(P)-1) for j in range(k)]
    j0=int(np.argmax(front+(S[:,0]>.19)*(1-np.abs(S[:,1])*20))); n_l=7 if boot else 5; lv,lf=[],[]
    for k in range(n_l):
        u=(.36+.52*k/(n_l-1)) if boot else ((.50 if kind=='canvas' else .42)+(.38 if kind=='canvas' else .46)*k/(n_l-1)); r=u*(M-1); r0=int(r); fr=r-r0; row=up[r0*N:(r0+1)*N]*(1-fr)+up[(r0+1)*N:(r0+2)*N]*fr
        w=5+int(2*u); P=[]
        for d in range(-w,w+1): p=row[(j0+d)%N]; q=row[(j0+d)%N]-row.mean(0); q[1]=abs(q[1])+.05; P.append(p+n_(q)*.0035+np.array([0,.0015,0]))
        v,f=tube(P,.0032); m=sum(len(x) for x in lv); lv.append(v); lf+=[tuple(i+m for i in q) for q in f]
    out.append(('laces',np.vstack(lv),lf)); return out
def place(parts,J,side,floor,k=1.0):
    """from the foot's space to the model's"""
    sg=1 if side=='L' else -1; a=J['ankle'+side]; d=J['toe'+side]-a; d[1]=0; d=n_(d); o=np.array([a[0],floor,a[2]]); lat=np.array([d[2],0,-d[0]])*sg   # outside: +x for the left foot
    R=[]
    for n,v,f in parts:
        q=o+(v[:,:1]*d+v[:,1:2]*np.array([0,1.,0])+v[:,2:]*lat)*k; f=[tuple(x) for x in f]; c=q.mean(0); N=normals(q,f)
        big=[x for x in f]; s=sum(np.dot(N[x[0]],q[x[0]]-c) for x in big[::7])
        if s<0: f=[x[::-1] for x in f]
        R.append((n,q,f))
    return R
