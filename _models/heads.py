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

"""The heads: a caricature of each one, on MakeHuman's face, with their cap, hood, hair, beard and glasses"""
import numpy as np
from human import *
from cloth import cut,smooth,normals,subdivide
BF=[tuple(f) for f in BODY]; BW=W0[:NB]
BIG=1.42                                                                             # a caricature's head
def lr(n,a): return [(n.replace('*',k),a) for k in 'lr']
U='expression/units/caucasian/'
FACES=dict(
 misael=[('head/head-round',.55),('head/head-fat-incr',.45),('head/head-scale-horiz-incr',.45),('chin/chin-width-incr',.55),('nose/nose-scale-horiz-incr',.5),('nose/nose-volume-incr',.4),('mouth/mouth-scale-horiz-incr',.3)],
 christian=[('head/head-rectangular',.6),('chin/chin-prominent-incr',.4),('chin/chin-bones-incr',.5),('nose/nose-scale-vert-incr',.25),('head/head-fat-decr',.3)]+lr('cheek/*-cheek-bones-incr',.4),
 daniel=[('head/head-oval',.5),('nose/nose-hump-incr',.4),('nose/nose-scale-vert-incr',.3),('head/head-fat-decr',.2)],
 eduardo=[('head/head-oval',.5),('head/head-fat-decr',.5),('chin/chin-prominent-incr',.35),('nose/nose-scale-vert-incr',.35)]+lr('cheek/*-cheek-bones-incr',.7),
 nikolas=[('head/head-round',.8),('head/head-fat-incr',.7),('chin/chin-width-incr',.4),('neck/neck-scale-horiz-incr',.5),('nose/nose-scale-horiz-incr',.35)],
 deivid=[('head/head-oval',.25),('head/head-rectangular',.45),('head/head-fat-decr',.45),('chin/chin-bones-incr',.7),('chin/chin-prominent-incr',.45),('chin/chin-width-incr',.2),('nose/nose-scale-vert-incr',.35),('nose/nose-point-up',.15),('mouth/mouth-lowerlip-volume-incr',.3)])
SHOUT=[('chin/chin-jaw-drop-incr',1.0),(U+'eyebrows-left-down',1),(U+'eyebrows-right-down',1),(U+'nose-compression',.7)]
PAIN=[(U+'eye-left-closure',.85),(U+'eye-right-closure',.85),(U+'eyebrows-left-down',1),(U+'eyebrows-right-down',1),(U+'mouth-retraction',.8),(U+'mouth-parling',.8),(U+'nose-compression',1)]
PLAIN=shape(.6,.55,.5,.7)                                                            # the plain face the masks are measured on
ss=lambda a,b,x: (lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def tube(P,r,k=8,flat=1,up=(0,1.,0)):
    """r: one radius or one for each point"""
    P=np.asarray(P,float); r=np.broadcast_to(r,(len(P),)); V=[]
    for i in range(len(P)):
        d=n_(P[min(i+1,len(P)-1)]-P[max(i-1,0)]); u=np.asarray(up); u=u if abs(d@u)<.95 else np.array([0,0,1.]); a=n_(np.cross(d,u)); b=np.cross(d,a)
        V+=[P[i]+(a*np.cos(t)+b*np.sin(t)*flat)*r[i] for t in np.arange(k)/k*2*np.pi]
    f=[(i*k+j,i*k+(j+1)%k,(i+1)*k+(j+1)%k,(i+1)*k+j) for i in range(len(P)-1) for j in range(k)]; n=len(V); V+=[P[0],P[-1]]
    f+=[((j+1)%k,j,n) for j in range(k)]+[((len(P)-1)*k+j,(len(P)-1)*k+(j+1)%k,n+1) for j in range(k)]; return out_(np.array(V),f)
def out_(v,f,c=None):
    """turns the faces outward"""
    N=normals(v,f); s=0
    if c is None:                                                                     # by its volume
        for q in f: a,b,d=v[q[0]],v[q[1]],v[q[2]]; s+=np.dot(a-v[0],np.cross(b-v[0],d-v[0]));
        for q in f:
            if len(q)==4: a,b,d=v[q[0]],v[q[2]],v[q[3]]; s+=np.dot(a-v[0],np.cross(b-v[0],d-v[0]))
    else: s=((v-c)*N).sum()
    return v,([q[::-1] for q in f] if s<0 else f)
def curve(P,n):
    P=np.asarray(P,float); m=len(P); t=np.linspace(0,m-1,n); i=np.minimum(t.astype(int),m-2); f=(t-i)[:,None]; g=lambda j:P[np.clip(i+j,0,m-1)]
    return .5*(2*g(0)+(g(1)-g(-1))*f+(2*g(-1)-5*g(0)+4*g(1)-g(2))*f**2+(3*g(0)-g(-1)-3*g(1)+g(2))*f**3)
def grid(V,m,wrap=False): return [(i*m+j,i*m+(j+1)%m,(i+1)*m+(j+1)%m,(i+1)*m+j) for i in range(len(V)//m-1) for j in range(m if wrap else m-1)]
class Head:
    def __init__(s,n,args,add):
        """add(name, shapes, faces, weights, material)"""
        s.n,s.put=n,add; base=dict(args); ex=tuple(base.pop('extra',())); face=tuple(FACES[n]); s.v0=shape(**base,extra=ex+face); s.J=joints(shape(**base,extra=ex)); s.nk=s.J['neck']
        s.P=np.array([0,s.nk[1]+.050,.030]); k=lambda e: shape(**base,extra=ex+face+tuple(e)); s.V=[s.big(s.v0),s.big(k(SHOUT)),s.big(k(PAIN))]
        s.W=np.zeros(len(B)); s.W[IX['neck']]=1; s.N=normals(s.V[0][:NB],BF); s.skin()
    def big(s,v,ref=None):
        r=s.v0 if ref is None else ref; t=ss(s.nk[1]+.005,s.nk[1]+.085,r[:,1])[:,None]; return s.P+(v-s.P)*(1+(BIG-1)*t)
    def at(s,p): p=np.atleast_2d(np.asarray(p,float))+s.nk-joints(PLAIN)['neck']; return s.big(p,p)
    def mark(s,x,y):
        """where a point of the plain face went, on this one"""
        a=PLAIN; d=np.hypot(a[:NB,0]-x,a[:NB,1]-y)+np.where(a[:NB,2]<.10,9,0); return s.V[0][np.argsort(d)[:3]].mean(0)
    def one(s,m): w=np.zeros((m,len(B))); w[:,IX['neck']]=1; return w
    def skin(s):
        v=s.v0; w=np.vstack([BW,np.zeros((len(v)-NB,len(B)))]); nk=w[:,IX['neck']]; hi=s.J['head'][1]
        keep=(nk>.12)&(np.arange(len(v))<NB)&(v[:,1]>s.nk[1]-.06)&(np.abs(v[:,0])<.115); u,f=cut(BF,keep[:NB])
        inn=(PLAIN[u][:,2]<.146-1.5*np.abs(PLAIN[u][:,0]))&(np.abs(PLAIN[u][:,0])<.032)&(PLAIN[u][:,1]>.724)&(PLAIN[u][:,1]<.786)&(PLAIN[u][:,2]>.03)     # inside the mouth
        out=[q for q in f if not all(inn[i] for i in q)]; ins=[q for q in f if all(inn[i] for i in q)]; W=BW[u].copy()
        t=ss(s.nk[1]+.03,s.nk[1]+.07,v[u][:,1])[:,None]; W=W*(1-t)+s.one(len(u))*t
        for nm,fs,m in (('head',out,'face'),('mouth',ins,'mouth')):
            a,g=cut(fs,np.ones(len(u),bool)); s.put(nm,[x[u][a] for x in s.V],g,W[a],m)
        for g_,m in (('helper-l-eye','face'),('helper-r-eye','face'),('helper-upper-teeth','teeth')):
            fs=[tuple(q) for q,g in zip(F,FG) if g==g_]; ids=sorted({i for q in fs for i in q}); ix={a:i for i,a in enumerate(ids)}; s.put(g_,[x[ids] for x in s.V],[tuple(ix[i] for i in q) for q in fs],s.one(len(ids)),m)
        h=(nk[:NB]>.9)&(v[:NB,1]>.80); q=s.V[0][:NB][h]; s.c=np.array([0,(q[:,1].min()+0),(q[:,2].max()+q[:,2].min())/2]); s.r=np.array([np.abs(q[:,0]).max(),q[:,1].max()-s.c[1],(q[:,2].max()-q[:,2].min())/2]); s.eye=s.big(s.v0)[SK['joints'][SK['bones']['eye.L']['head']]].mean(0)
    def shell(s,name,mask,high,mat='hair',push=(0,0,0),ex=1.0,sub=True):
        """hair on the skin: rises where the mask is above 0 and dives under the skin at its edge"""
        v=PLAIN[:NB]; m=mask(v[:,0],v[:,1],v[:,2]); u,f=cut(BF,(m>-.6)&(BW[:,IX['neck']]>.5)&(v[:,2]>-.2));
        if not f: print('nothing',name); return
        m=np.clip(m[u],-1,1); o=(-.004+(high+.004)*ss(-.05,.75,m))[:,None]; p=np.clip(m,0,1)[:,None]**ex; q=[x[:NB][u]+s.N[u]*o*BIG+np.array(push)*p*BIG for x in s.V]; w=s.one(len(u))
        if sub: f0=f; q=[subdivide(x,f0,w,1) for x in q]; f,w=q[0][1],q[0][2]; q=[x[0] for x in q]
        s.put(name,q,f,w,mat)
    # ── what they wear on it ──
    def dome(s,name,mat,grow=.012,lo=.0,tilt=.10,tall=1.0,front=.0,n=40,m=14):
        """the crown of a cap. lo: where it sits, above the eyes · tilt: how much lower behind"""
        r=s.r+grow; c=s.c; a=np.linspace(0,2*np.pi,n,endpoint=False); V=[]; base=s.eye[1]+lo
        for i,e in enumerate(np.linspace(0,1,m)):
            k=np.cos(e*np.pi/2)**(.62 if front else .8); y=np.sin(e*np.pi/2)**1.0; z=np.cos(a)*r[2]*k; x=np.sin(a)*r[0]*k
            top=c[1]+r[1]*tall+front*np.clip(np.cos(a),0,1)*k; b=base+tilt*(z/r[2]*.5-.5)*.6; V.append(np.c_[x,b+(top-b)*y,c[2]+z])
        in_=V[0].copy(); in_[:,0]*=.93; in_[:,2]=c[2]+(in_[:,2]-c[2])*.93; in_[:,1]+=.012; V=[in_]+V; V=np.vstack(V); s.rim=V[n:2*n].copy(); s.crown=V[n:].reshape(m,n,3); f=grid(V,n,True); v,f=out_(V,f); s.put(name,[v],f,s.one(len(v)),mat)
        P=s.crown[:,[0]].reshape(-1,3); Q=s.crown[::-1,[n//2]].reshape(-1,3); L=np.vstack([P,Q[1:]]); L=L+(L-c)/np.linalg.norm(L-c,axis=1,keepdims=True)*.0006; v,f=tube(L,.0014,5); s.put('seam',[v],f,s.one(len(v)),'ink')
        v,f=tube(curve([c+[0,r[1]*tall+.002,-.010],c+[0,r[1]*tall+.007,0],c+[0,r[1]*tall+.002,.010]],5),[.004,.009,.010,.009,.004]); s.put('button',[v],f,s.one(len(v)),mat)
        for j in (n//6,n-n//6,n//3,n-n//3): P=s.crown[:,j]; P=P+(P-c)/np.linalg.norm(P-c,axis=1,keepdims=True)*.0005; v,f=tube(P,.0009,4); s.put('seam',[v],f,s.one(len(v)),'ink')
    def visor(s,mat,long=.085,wide=62,drop=.018,curl=.022,edge=None,thick=.0045):
        n=25; a=np.radians(np.linspace(-wide,wide,n)); m=8; r=s.r+.012; c=s.c; T=[]
        A=np.arctan2(s.rim[:,0]/r[0],(s.rim[:,2]-c[2])/r[2]); o=np.argsort(A); rim=np.c_[[np.interp(a,A[o],s.rim[o,k]) for k in range(3)]].T; rim[:,1]+=.004
        for t in np.linspace(0,1,m):
            L=long*np.cos(a/np.radians(wide)*np.pi/2*.93)**.42; p=rim.copy(); p[:,2]+=L*t-.006*(1-t); p[:,0]*=1+.10*t*np.cos(a); p[:,1]-=drop*t+curl*(a/np.radians(wide))**2*(.35+.65*t)-.004; T.append(p)
        up=np.vstack(T); dn=up-[0,thick,0]; k=len(up); f=grid(up,n); f=[q[::-1] for q in f]+[tuple(i+k for i in q) for q in f]
        ring=[(m-1)*n+j for j in range(n)]; f+=[(a_,b_,b_+k,a_+k) for a_,b_ in zip(ring,ring[1:])]; v,f=np.vstack([up,dn]),f; N=normals(up,grid(up,n));
        if N[:,1].mean()>0: f=[q[::-1] for q in f]
        s.put('visor',[v],f,s.one(len(v)),mat)
        if edge: L=np.vstack([T[t][:1] for t in range(2,m)]+[T[-1]]+[T[t][-1:] for t in range(m-1,1,-1)]); v,f=tube(curve(L,40),.0052,6); s.put('edge',[v],f,s.one(len(v)),edge)
    def hood(s,mat,grow=.036,peak=.028,open_=.92,low=-.235,ahead=.0):
        """an arch from the chest over the head and down again, closing behind"""
        c=np.array([0,s.eye[1]+.002,s.c[2]]); r=s.r+grow; top=s.c[1]+s.r[1]+grow*.75-c[1]; n=41; ph=np.linspace(-1,1,n); V=[]
        zf=s.c[2]+s.r[2]*open_+ahead
        def arch(rx,up,dn,z,back):
            a=ph*np.pi*.86; x=np.sin(a)*rx; y=np.cos(a); y=np.where(y>0,y*up,y*dn); x=np.where(np.cos(a)<0,x*(1.0-.02*np.cos(a)),x); return np.c_[x,c[1]+y,z-back*np.cos(a)*0+(-.050*np.clip(-np.cos(a),0,1)**1.5)]
        rows=[(.80,.84,.90,-.012),(.90,.93,.97,.004),(1.0,1.0,1.0,.002),(1.02,1.03,1.0,-.022)]
        for a_,b_,d_,z in rows: V.append(arch(r[0]*a_,top*b_,-low*d_,zf+z,0))
        for t in np.linspace(.12,1,11):
            k=np.sqrt(max(0,1-(t*.985)**2.6)); q=arch(r[0]*1.03*max(k,.10),(top*1.03+peak*np.sin(min(1,t*1.25)*np.pi*.62)*(1-t*.5))*max(k,.10),-low*(1-.15*t)*max(k,.45),zf-.022-(2*r[2]*.93)*t,0); V.append(q)
        V=np.vstack(V); f=grid(V,n); v,f=out_(V,f,c=np.array([0,c[1],s.c[2]])); w=s.one(len(v)); t=ss(s.nk[1]+.055,s.nk[1]-.015,v[:,1])[:,None]*.75; w[:,IX['neck']]=1-t[:,0]; w[:,IX['chest']]=t[:,0]
        s.put('hood',[v],f,w,mat); R=V[2*n:3*n]; v,f=tube(R+[0,0,.0035],.0012,4); s.put('seam',[v],f,w[2*n:3*n].repeat(4,0).tolist()+[w[2*n]]+[w[3*n-1]],'ink')
    def glasses(s,mat='frame',w=.0245,h=.0165,ahead=.040,r=.0021,square=3.2,dy=-.001,ex=.0335):
        e=s.eye; Z=e[2]+ahead*BIG
        for sg in (-1,1):
            a=np.linspace(0,2*np.pi,33); cx=np.sign(np.cos(a))*np.abs(np.cos(a))**(2/square)*w; cy=np.sign(np.sin(a))*np.abs(np.sin(a))**(2/square)*h; cy=np.where(cy<0,cy*1.05,cy)
            P=np.c_[sg*(ex+cx)*BIG,e[1]+(dy+cy)*BIG,Z-((ex+cx)**2*7.)*BIG]; v,f=tube(P,r*BIG,6); s.put('glasses',[v],f,s.one(len(v)),mat)
            T=np.array([P[0]+[0,h*.35*BIG,0],[sg*.0735*BIG,e[1]+.008*BIG,Z-.042*BIG],[sg*.0765*BIG,e[1]+.010*BIG,Z-.105*BIG]]); v,f=tube(curve(T,8),r*.95*BIG,6); s.put('glasses',[v],f,s.one(len(v)),mat)
        q=ex-w; v,f=tube(curve([[-q*BIG,e[1]+.004*BIG,Z-q*q*7*BIG],[0,e[1]+.008*BIG,Z+.001],[q*BIG,e[1]+.004*BIG,Z-q*q*7*BIG]],9),r*BIG,6); s.put('glasses',[v],f,s.one(len(v)),mat)
    def lock(s,P,r,mat='hair',wave=.010,turns=2.2,ph=0,n=22,flat=.55):
        """a lock of hair along a line; what is below the neck goes with the chest"""
        C=curve(P,n); t=np.linspace(0,1,n); d=np.gradient(C,axis=0); o=np.cross(d,[0,0,1.]); o/=np.maximum(np.linalg.norm(o,axis=1,keepdims=True),1e-6)
        C=C+o*(wave*np.sin(t*turns*2*np.pi+ph)*ss(0,.25,t))[:,None]+np.array([0,0,1.])*(wave*.6*np.cos(t*turns*2*np.pi+ph)*ss(0,.25,t))[:,None]
        R=r*(.55+.75*np.sin(np.clip(t*1.05,0,1)*np.pi)**.7)*(1-t**5*.85); R[-1]=r*.08; v,f=tube(C,R,8,flat,up=(0,0,1.)); w=s.one(len(v)); k=ss(s.nk[1]+.05,s.nk[1]-.06,v[:,1]); w[:,IX['neck']]=1-k; w[:,IX['chest']]=k; s.put('lock',[v],f,w,mat)
# ── Masks for beards and hair, on the face before it is made bigger. Above 0: hair ──
def moustache(wide=.034,thick=.0060,y=.7598,fall=11): return lambda x,Y,z: np.where(z>.10,np.minimum(1-np.abs(Y-(y-fall*x*x))/(thick*(1-.35*np.abs(x)/wide)),(wide-np.abs(x))/.006),-1)
def patch(w=.0075,top=.738,low=.716): return lambda x,y,z: np.where(z>.10,np.minimum.reduce([1-np.abs(x)/w,(top-y)/.005,(y-low)/.005]),-1)
def goatee(w=.031,top=.7335): return lambda x,y,z: np.where(z>.055,np.minimum.reduce([(w+.10*np.clip(top-y,0,.05)-np.abs(x))/.012,(top+4*x*x-y)/.010,(z-.060)/.02]),-1)
def full(top=.742,rise=.62,edge=.012):
    def m(x,y,z):
        a=np.abs(x); line=np.where(a<.030,.7335+6*x*x,top+rise*(a-.030)); return np.where(z>.015,np.minimum.reduce([(line-y)/edge,(z-.018)/.02,(y-.660)/.02]),-1)
    return m
def scalp(front=.862,temple=.060,ear=.800,nape=.735):
    """hair: above the hairline ahead, behind the temples and down to the nape"""
    def m(x,y,z):
        line=np.interp(z,[-.08,-.02,.035,.062,.088,.105,.125,.16],[nape,nape+.018,ear-.012,ear-.004,front-.040,front-.012,front,front-.006]); ear_=(np.abs(x)>.074)&(y>ear-.045)&(y<ear+.022)&(z>-.012)&(z<.060); return np.where(ear_,-1,(y-line)/.016)
    return m
def misael(h):
    h.shell('hair',scalp(front=.90,ear=.786,nape=.742),.006); h.dome('cap','cap',grow=.015,lo=.060,tilt=.12,tall=1.0,front=.012); h.visor('visor',long=.088,wide=60,drop=.020,curl=.026)
def christian(h):
    h.shell('hair',scalp(front=.874,ear=.806,nape=.748),.0060); h.shell('moustache',moustache(.036,.0058,fall=12),.0050); h.shell('beard',goatee(.029),.013,push=(0,-.060,.010),ex=1.25); h.shell('patch',patch(),.004)
    c=h.at([0,.893,-.052])[0]; a=np.linspace(0,np.pi,7); V=[]                          # tied behind
    v,f=tube(np.array([c+[0,.006*0,.020],c+[0,.004,.008],c+[0,.007,-.008],c+[0,.006,-.026],c+[0,.0,-.040]]),[.014,.030,.036,.030,.010],12,.95); h.put('bun',[v],f,h.one(len(v)),'hair')
def daniel(h):
    h.shell('moustache',moustache(.033,.0066),.006); h.shell('beard',full(),.012,push=(0,-.020,.002),ex=1.5)
    h.dome('cap','cap',grow=.012,lo=.060,tilt=.12,tall=.97,front=.006); h.visor('visor',long=.080,wide=58,drop=.012,curl=.020); h.glasses(w=.0255,h=.0160,square=4.5); h.hood('hood',grow=.034,peak=.034,ahead=-.030)
    for i,(x,z,l,r) in enumerate(((-.088,.085,.30,.011),(-.066,.100,.34,.012),(-.104,.066,.24,.010),(.080,.095,.32,.012),(.100,.080,.27,.011),(.062,.104,.25,.010))): y=h.nk[1]+.045; h.lock([[x*.9,y,z],[x*1.02,y-.06,z+.030],[x*1.05,y-l*.6,z+.075],[x*.95,y-l,z+.070]],r,wave=.004,turns=1.5,ph=i*1.7)
def eduardo(h):
    h.shell('moustache',moustache(.030,.0052,fall=10),.0045); h.shell('patch',patch(.0085,.736,.708),.0045); h.shell('hair',scalp(front=.862,ear=.800,nape=.745),.006); h.hood('hood',grow=.026,peak=.022,ahead=-.012)
def nikolas(h):
    h.shell('moustache',moustache(.031,.0056),.0048); h.shell('patch',patch(.0080,.738,.706),.0045); h.glasses(w=.0265,h=.0185,square=3.0)
def deivid(h):
    h.shell('patch',lambda x,y,z: np.where(z>.09,np.minimum.reduce([1-np.abs(x)/.013,(.716-y)/.006,(y-.690)/.006]),-1),.0022)
    h.dome('cap','cap',grow=.017,lo=.062,tilt=.11,tall=1.12,front=.020); h.visor('visor',long=.096,wide=60,drop=.004,curl=.012,edge='band'); rng=np.random.RandomState(4); y0=h.eye[1]+.030; ny=h.nk[1]
    for sg in (-1,1):                                                                 # long and wavy, over the shoulders and down the back
        for i,(a,l,r) in enumerate(((64,.34,.018),(78,.40,.021),(92,.42,.023),(106,.40,.024),(122,.38,.024),(140,.38,.024),(160,.38,.024),(72,.30,.016),(98,.33,.019))):
            t=np.radians(a); x,z=np.sin(t)*(h.r[0]+.004)*sg,h.c[2]+np.cos(t)*(h.r[2]+.002); fw=a<112; j=rng.rand(4)-.5
            P=[[x*.96,y0,z*1.0],[x*1.12,y0-.09,z-.004],[x*1.16+.01*j[0],ny+.055,z*(.9)+(.012 if fw else -.02)],[sg*(.115 if fw else .085)+.02*j[1],ny-.045,(.088 if fw else -.085)+.02*j[2]],[sg*(.105 if fw else .075)+.03*j[3],y0-l-.02*i%.03,(.125 if fw else -.110)]]
            h.lock(P,r,wave=.012,turns=2.4,ph=i*1.3+sg)
WHO=dict(misael=misael,christian=christian,daniel=daniel,eduardo=eduardo,nikolas=nikolas,deivid=deivid)
