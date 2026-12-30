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

"""The human under the clothes: MakeHuman's mesh (CC0), shaped, with a small skeleton and the game's poses.

MAKEHUMAN is the folder of a clone of https://github.com/makehumancommunity/makehuman
"""
import json,numpy as np,os,functools
D=os.environ.get('MAKEHUMAN','makehuman')+'/makehuman/data/'
V0=[];F=[];FG=[];g=''
for l in open(D+'3dobjs/base.obj'):
    if l.startswith('v '): V0.append([float(x) for x in l.split()[1:4]])
    elif l.startswith('g '): g=l.split()[1]
    elif l.startswith('f '): F.append([int(t.split('/')[0])-1 for t in l.split()[1:]]); FG.append(g)
V0=np.array(V0); BODY=[f for f,g in zip(F,FG) if g=='body']; NB=max(max(f) for f in BODY)+1
@functools.lru_cache(None)
def target(n):
    i,d=[],[]
    for l in open(D+'targets/'+n+'.target'):
        if l[0] in '#\n' or not l.strip(): continue
        a=l.split(); i.append(int(a[0])); d.append([float(x) for x in a[1:4]])
    return np.array(i,int),np.array(d,float).reshape(-1,3)
def tri(x): return {'min':max(0,1-2*x),'average':1-abs(2*x-1),'max':max(0,2*x-1)}
def shape(muscle=.5,weight=.5,height=.5,ideal=.5,extra=()):
    v=V0.copy()
    def add(n,w):
        if w>1e-4: i,d=target(n); v[i]+=d*w
    for r in ('caucasian','asian','african'): add(f'macrodetails/{r}-male-young',1/3)
    for m,a in tri(muscle).items():
        for w,b in tri(weight).items():
            c=a*b
            add(f'macrodetails/universal-male-young-{m}muscle-{w}weight',c)
            add(f'macrodetails/height/male-young-{m}muscle-{w}weight-{"max" if height>.5 else "min"}height',c*abs(2*height-1))
            add(f'macrodetails/proportions/male-young-{m}muscle-{w}weight-{"ideal" if ideal>.5 else "uncommon"}proportions',c*abs(2*ideal-1))
    for n,w in extra: add(n,w)
    return v/10.                                                                    # metres
SK=json.load(open(D+'rigs/default.mhskel')); WT=json.load(open(D+'rigs/default_weights.mhw'))['weights']
# the game's bones, and which of MakeHuman's go in each
B=['pelvis','spine','chest','neck']+[b+s for s in 'RL' for b in ('clav','arm1','arm2','fore1','fore2','hand','thigh1','thigh2','shin','foot')]
IX={b:i for i,b in enumerate(B)}
def bone_of(n):
    s=n[-1] if n[-2:] in('.L','.R') else ''; b=n[:-2] if s else n
    for p,t in (('finger','hand'),('metacarpal','hand'),('wrist','hand'),('toe','foot'),('foot','foot'),('lowerleg','shin'),('upperleg01','thigh1'),('upperleg02','thigh2'),('lowerarm01','fore1'),('lowerarm02','fore2'),('upperarm01','arm1'),('upperarm02','arm2'),('shoulder01','clav'),('clavicle','clav')):
        if b.startswith(p): return t+s
    if b.startswith('pelvis') or b in('root','spine05'): return 'pelvis'
    if b in('spine04','spine03'): return 'spine'
    if b in('spine02','spine01') or b.startswith('breast'): return 'chest'
    return 'neck'
W0=np.zeros((len(V0),len(B)))
for n,l in WT.items():
    j=IX[bone_of(n)]
    for i,w in l: W0[i,j]+=w
W0/=np.maximum(W0.sum(1,keepdims=True),1e-9)
def joint(v,n,end='head'): return v[SK['joints'][SK['bones'][n][end]]].mean(0)
def joints(v):
    J={'hip':(joint(v,'upperleg01.L')+joint(v,'upperleg01.R'))/2,'spine':joint(v,'spine04'),'chest':joint(v,'spine02'),'neck':joint(v,'neck01'),'head':joint(v,'head')}
    for s in 'LR':
        for k,n in (('clav','clavicle'),('arm','upperarm01'),('elbow','lowerarm01'),('wrist','wrist'),('leg','upperleg01'),('knee','lowerleg01'),('ankle','foot')): J[k+s]=joint(v,n+'.'+s)
        J['knuckle'+s]=joint(v,'finger3-1.'+s); J['toe'+s]=joint(v,'toe2-1.'+s)
    return J
# ── Fingers ──
def rodr(a,t):
    a=a/np.linalg.norm(a); K=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]]); return np.eye(3)+np.sin(t)*K+(1-np.cos(t))*K@K
def fingers(v,kind):
    """bakes a fist, a grip or a loose hand into the rest shape"""
    v=v.copy(); r=np.deg2rad
    C={'fist':((54,84,52),(58,86,54),(62,88,54),(66,90,54)),'loose':((14,24,14),(20,30,18),(26,36,22),(30,40,26)),'grip':((34,66,48),(40,70,50),(46,72,52),(52,74,52)),'claw':((-6,34,34),(-4,34,34),(-4,34,34),(-6,34,34))}[kind]
    # the thumb's three bones: how much along the hand, toward the little finger and out of the palm
    T={'fist':((.6,-.05,.75),(.68,.42,.62),(.45,.85,.30)),'loose':((.75,-.45,.45),(.9,-.25,.35),(.95,-.05,.3)),'grip':((.6,-.1,.75),(.7,.3,.65),(.55,.75,.35)),'claw':((.7,-.6,.4),(.8,-.2,.6),(.6,.2,.8))}[kind]
    together={'fist':1,'grip':.85,'loose':.45,'claw':-.25}[kind]
    for s in 'LR':
        v0=v.copy(); J=lambda n,e='head': joint(v0,n+'.'+s,e)
        wr,i1,p1=J('wrist'),J('finger2-1'),J('finger5-1'); mid=n_(J('finger3-3','tail')-J('finger3-1')); hd=n_(J('finger3-1')-wr)
        lat=p1-i1; lat=n_(lat-hd*np.dot(lat,hd)); pn=np.cross(hd,lat); a=J('finger3-1'); bend=np.cross(J('finger3-2')-a,J('finger3-3','tail')-a)
        ax=lat*(np.sign(np.dot(bend,lat)) or 1); out=np.cross(ax,hd)                    # curling turns the fingers toward out, the palm's side
        def move(M,n):
            w=np.zeros(len(v)); 
            for i,x in WT[f'{n}.{s}']: w[i]=x
            return ((np.c_[v0,np.ones(len(v0))]@M.T)[:,:3]-v0)*w[:,None]
        def about(o,R): M=np.eye(4); M[:3,:3]=R; M[:3,3]=o-R@o; return M
        for f in range(2,6):
            M=np.eye(4); o=J(f'finger{f}-1'); d=J(f'finger{f}-2')-o; d=n_(d-out*np.dot(d,out)); t=np.arctan2(np.dot(np.cross(d,hd),out),np.dot(d,hd))
            A=rodr(out,t*together)
            for k in range(3): M=M@about(J(f'finger{f}-{k+1}'),(A if k==0 else np.eye(3))@rodr(A.T@ax if k==0 else A.T@ax,r(C[f-2][k]))); v+=move(M,f'finger{f}-{k+1}')
        P=np.eye(3); at=J('finger1-1')
        for k in range(3):
            o=J(f'finger1-{k+1}'); e=J(f'finger1-{k+2}') if k<2 else J('finger1-3','tail'); d=n_(e-o); g=n_(hd*T[k][0]+lat*T[k][1]+out*T[k][2]); c=np.cross(d,g); l=np.linalg.norm(c)
            P=rodr(c,np.arctan2(l,np.dot(d,g))) if l>1e-6 else np.eye(3)
            M=np.eye(4); M[:3,:3]=P; M[:3,3]=at-P@o; v+=move(M,f'finger1-{k+1}'); at=at+P@(e-o)
    return v
# ── The game's poses in three dimensions (the same sums as assets/js/body.js) ──
REST=dict(x=0,h=180,g=0,rot=0,lean=5,chest=5,head=0,tw=0,fa=50,fb=128,na=8,nb=118,ft=33,fs=-3,ff=0,nt=-11,ns=-31,nf=-4)
n_=lambda a: a/np.linalg.norm(a)
def rz(t): c,s=np.cos(np.deg2rad(t)),np.sin(np.deg2rad(t)); return np.array([[c,-s,0],[s,c,0],[0,0,1.]])
def yaw(t):
    """model (faces +z, its left at +x) to game (front +x, the viewer at +z), turned t degrees toward the viewer"""
    c,s=np.cos(np.deg2rad(t)),np.sin(np.deg2rad(t)); return np.array([[s,0,c],[0,1,0],[-c,0,s]])
def frame(d,h): d=n_(d); h=n_(h-d*np.dot(h,d)); return np.c_[h,d,np.cross(h,d)]
def ang(a,z): r=np.deg2rad(a); return n_(np.array([np.sin(r),-np.cos(r),z]))
def solve(p,J):
    """a rotation and an origin for each bone; everything around the hips"""
    p={**REST,**p}; tw=p['tw']; yc=50-56*max(tw,0)-16*min(tw,0); yp=34-20*max(tw,0)-6*min(tw,0)
    T={}; hip=np.zeros(3)
    Rp=rz(-p['lean'])@yaw(yp); Rc=rz(-p['lean']-p['chest'])@yaw(yc); Rs=rz(-p['lean']-p['chest']*.4)@yaw((yc+yp)/2)
    T['pelvis']=(Rp,J['hip'],hip); sp=hip+Rp@(J['spine']-J['hip']); T['spine']=(Rs,J['spine'],sp)
    ch=sp+Rs@(J['chest']-J['spine']); T['chest']=(Rc,J['chest'],ch); nk=ch+Rc@(J['neck']-J['chest'])
    T['neck']=(rz(-(p['lean']+p['chest'])*.55-p['head'])@yaw(yc*.75+8),J['neck'],nk)
    e_=np.clip((p['nb']-62)/50,0,1); e_=e_*e_*(3-2*e_)
    for s,a,b,za,zb in (('R','na','nb',.34,.12-.42*e_),('L','fa','fb',-.10,.10)):
        side=1 if s=='R' else -1
        ua,fo=ang(p[a],za),ang(p[b],zb); up0,fo0=J['elbow'+s]-J['arm'+s],J['wrist'+s]-J['elbow'+s]
        # the elbow's hinge: square to both bones; when the arm is straight, the one it would have
        c=np.cross(ua,fo); k=np.linalg.norm(c); de=np.array([0,0,1.]); c=c*(1 if c[2]>=0 else -1) if k>1e-6 else de
        t=min(1,k/.35); hg=n_(c/max(k,1e-6)*t+de*(1-t)); h0=n_(np.cross(up0,fo0)); h0=h0 
        q0=np.dot(np.cross(up0,fo0),h0)
        # clavicle: goes up with the arm
        lift=np.degrees(np.arccos(np.clip(-ua[1],-1,1))); cl=n_(Rc@(J['arm'+s]-J['clav'+s])); ax=np.cross(cl,ua); m=max(0,lift-45)*.2
        Rk=(rodr(ax,np.deg2rad(m)) if np.linalg.norm(ax)>1e-3 and m>0 else np.eye(3))@Rc
        co=ch+Rc@(J['clav'+s]-J['chest']); T['clav'+s]=(Rk,J['clav'+s],co); so=co+Rk@(J['arm'+s]-J['clav'+s])
        Ru=frame(ua,hg)@frame(up0,h0).T; Rf=frame(fo,hg)@frame(fo0,h0).T
        d0=Rk@n_(up0); sw=np.cross(d0,ua); l=np.linalg.norm(sw); Rw=(rodr(sw,np.arctan2(l,np.dot(d0,ua))) if l>1e-5 else np.eye(3))@Rk   # no twist
        el=so+Ru@up0; T['arm1'+s]=(half(Rw,Ru,.35),J['arm'+s],so); T['arm2'+s]=(Ru,J['arm'+s],so); T['fore1'+s]=(Rf,J['elbow'+s],el)
        wr=el+Rf@fo0; T['fore2'+s]=(Rf,J['elbow'+s],el); T['hand'+s]=(Rf,J['wrist'+s],wr)
    for s,a,b,f,za,zb,out in (('R','nt','ns','nf',.16,.05,42),('L','ft','fs','ff',-.10,-.02,14)):
        th,sh=ang(p[a],za),ang(p[b],zb); t0,s0=J['knee'+s]-J['leg'+s],J['ankle'+s]-J['knee'+s]
        o=np.deg2rad(out); hx=np.array([np.sin(o),0,-np.cos(o)])                       # the knee's hinge: the leg's left, as the toes are turned out
        L0=np.array([1.,0,0]); Rt=frame(th,hx)@frame(t0,L0).T; Rh=frame(sh,hx)@frame(s0,L0).T
        lo=hip+Rp@(J['leg'+s]-J['hip']); d0=Rp@n_(t0); sw=np.cross(d0,th); l=np.linalg.norm(sw); Rw=(rodr(sw,np.arctan2(l,np.dot(d0,th))) if l>1e-5 else np.eye(3))@Rp
        T['thigh1'+s]=(half(Rw,Rt,.4),J['leg'+s],lo); T['thigh2'+s]=(Rt,J['leg'+s],lo); kn=lo+Rt@t0; T['shin'+s]=(Rh,J['knee'+s],kn)
        an=kn+Rh@s0; T['foot'+s]=(rz(-p[f])@yaw(out),J['ankle'+s],an)
    return T
def half(A,B,t):
    R=B@A.T; a=np.arccos(np.clip((np.trace(R)-1)/2,-1,1)); ax=np.array([R[2,1]-R[1,2],R[0,2]-R[2,0],R[1,0]-R[0,1]])
    return A if np.linalg.norm(ax)<1e-6 else rodr(ax,a*t)@A
def skin(v,w,T,inverse=False):
    A=np.zeros((len(B),3,4))
    for i,b in enumerate(B): R,o,t=T[b]; A[i,:,:3]=R; A[i,:,3]=t-R@o
    M=np.einsum('vb,bij->vij',w,A)
    if inverse: return np.linalg.solve(M[:,:,:3],(v-M[:,:,3])[...,None])[...,0]
    return np.einsum('vij,vj->vi',M[:,:,:3],v)+M[:,:,3]
