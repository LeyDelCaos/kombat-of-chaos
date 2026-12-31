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

"""Dresses the fighters: python3 dress.py <id> ...  ->  out/<id>.pkl

Needs Blender as a Python module (pip install bpy); the cloth takes some minutes for each fighter.
"""
import sys,numpy as np
from cloth import *
BF=[tuple(f) for f in BODY]; BW=W0[:NB]; ix=lambda *b: [IX[k] for k in b]
MAT=dict(skin=0,top=1,pants=2,shoe=3,sole=4,inner=5,trim=6,collar=7,hide=8,claw=9,belt=10,glow=11,face=12,hair=13,cap=14,visor=15,frame=16,rubber=17,lace=18,hood=19,ink=20,band=21,teeth=22,mouth=23)
PART=dict(base=0,armR=1,front=2,handL=3)                                              # what is drawn again in front of heads and instruments
def side(b): return [k for k in B if k[:-1]==b]
def wsum(w,*bs): return w[:,[IX[k] for b in bs for k in (side(b) or [b])]].sum(1)
def loop(f):
    """the open edges, as ordered loops"""
    d={}
    e=edges(f)
    for q in f:
        for a,b in zip(q,q[1:]+q[:1]):
            if e[(min(a,b),max(a,b))]==1: d[a]=b
    out=[]
    while d:
        s=next(iter(d)); l=[s]; n=d.pop(s)
        while n!=s: l.append(n); n=d.pop(n)
        out.append(l)
    return out
def extend(v,f,w,ring,steps):
    """sews more cloth to an open edge: steps of (out, down)"""
    v,w,f=list(v),list(w),list(f); prev=ring; c=np.mean([v[i] for i in ring],0)
    for o,d in steps:
        new=[]
        for i in prev:
            r=np.array(v[i])-c; r[1]=0; new.append(len(v)); v.append(np.array(v[i])+n_(r)*o+[0,-d,0]); w.append(w[i])
        for k in range(len(prev)): a,b=prev[k],prev[(k+1)%len(prev)]; f.append((b,a,new[k],new[(k+1)%len(prev)]))
        prev=new
    return np.array(v),f,np.array(w)
def bold(v,f,k,big=22,fine=6):
    b=smooth(v,f,big,.5); return b+(smooth(v,f,fine,.45)-b)*k
class Fighter:
    def __init__(s,**shape_): s.v=shape(**shape_); s.J=joints(s.v); s.b=s.v[:NB]; s.n=normals(s.b,BF); s.pieces=[]; s.cb,s.cw,s.cf=s.b,BW,BF
    bold=1.3
    def under(s,r,f,w):
        """what is worn above falls on this too"""
        n=len(s.cb); s.cb=np.vstack([s.cb,r[0]]); s.cf=s.cf+[tuple(i+n for i in q) for q in f]; s.cw=np.vstack([s.cw,w])
    def hide(s,name,above):
        """takes away what is never seen, so it can't come through"""
        for p in s.pieces:
            if p['name']==name: u,p['f']=cut(p['f'],p['v'][0][:,1]<above); p['v']=p['v'][:,u]; p['w']=p['w'][u]
    def add(s,name,vs,f,w,mat,part='base',hand=None):
        vs=[np.asarray(x) for x in (vs if isinstance(vs,(list,tuple)) else [vs])]; vs=(vs*3)[:3] if len(vs)==1 else vs
        s.pieces.append(dict(name=name,v=np.array(vs),f=f,w=np.asarray(w),mat=MAT[mat],part=PART[part],hand=hand or '')); print(name,len(vs[0]),flush=True)
    # ── shoes ──
    def shoes(s,kind='sneaker',size=1.12):
        import feet
        J=s.J; V,Fc,Wc=[],[],[]; s.floor=s.b[:,1].min()-.012; mat=dict(upper='shoe',cap='sole',outsole='rubber',midsole='sole',laces='lace')
        for k in 'RL':
            for n,v,f in feet.place(feet.shoe(kind),J,k,s.floor,size):
                u,f=cut(f,np.ones(len(v),bool)); v=v[u]; w=np.zeros((len(v),len(B))); w[:,IX['foot'+k]]=1; s.add(n+k,v,f,w,mat[n]); V.append(v); Fc.append(f); Wc.append(w)
        # the cloth falls on the body and on the shoes
        u,f=cut(BF,~((wsum(BW,'foot')>.5)&(s.b[:,1]<J['ankleR'][1]+.03))); v,w=[s.b[u]],[BW[u]]; n=len(u)
        for a,b,c in zip(V,Fc,Wc): f=f+[tuple(i+n for i in q) for q in b]; v.append(a); w.append(c); n+=len(a)
        s.cb,s.cf,s.cw=np.vstack(v),f,np.vstack(w)
    # ── trousers ──
    def trousers(s,ease=.016,leg=.022,cargo=False,**k):
        J=s.J; keep=(wsum(BW,'thigh1','thigh2','shin','pelvis','spine')>.5)&(s.b[:,1]<J['hip'][1]+.10)&(s.b[:,1]>J['ankleR'][1]+.045)
        u,f=cut(BF,keep); v=s.b[u]; w=BW[u]; y=v[:,1]
        down=np.clip((J['hip'][1]-.05-y)/.5,0,1); v=v+s.n[u]*(.010+(ease-.010)*np.clip((J['hip'][1]+.06-y)/.10,0,1)+(leg-ease)*down)[:,None]
        v=smooth(v,f,16,.5)
        for l in loop(f):                                                              # long, so they pile up on the shoes
            if v[l][:,1].mean()<J['kneeR'][1]: v,f,w=extend(v,f,w,l,[(.002,.018),(.0,.014)])
        v,f,w=subdivide(v,f,w,1); pin=np.clip((v[:,1]-(J['hip'][1]+.06))/.025,0,1)
        r=drape(v,f,w,s.cb,s.cf,s.cw,J,[NEUTRAL,BENT,HIGH],pin,**{**dict(grow=.07,bend=6,stiff=10,mass=.35,quality=6),**k}); r=[bold(x[1],f,s.bold) for x in r]
        s.under(r,f,w); s.add('trousers',r,f,w,'pants')
        if cargo:
            for sd,sg in (('R',-1),('L',1)):
                a,b=J['leg'+sd],J['knee'+sd]; t=(r[0][:,1]-b[1])/(a[1]-b[1]); c=a+(b-a)*(1-t)[:,None]; o=r[0]-c; z=np.degrees(np.arctan2(o[:,2],o[:,0]*sg))
                s.pocket(r,f,w,(t>.16)&(t<.52)&(np.abs(z-8)<44)&(r[0][:,0]*sg>0),'pants',.011)
        return r,f,w
    def pocket(s,r,f,w,keep,mat,out=.01):
        u,g=cut(f,keep);
        if not g: return
        q=[]
        for x in r: n=normals(x,f); y=smooth(x[u]+n[u]*out,g,6,.5,lock=False); q.append(y)
        l=loop(g); W=w[u]; m=len(u); rim=[i for a in l for i in a]
        q=[np.vstack([a,x[u][rim]-normals(x,f)[u][rim]*.004]) for a,x in zip(q,r)]; pos={(k,i):m+j for j,(k,i) in enumerate((k,i) for k,a in enumerate(l) for i in a)}
        for k,a in enumerate(l): g=g+[(b,c_,pos[(k,c_)],pos[(k,b)])[::-1] for b,c_ in zip(a,a[1:]+a[:1])]
        s.add('pocket',q,g,np.vstack([W,W[rim]]),mat)
    # ── what they wear above ──
    def upper(s,name,mat,torso=.028,sleeve=.026,cuff=.012,hem=2,sleeves='long',neck=.35,grow=.07,sm=26,open_=None,rib=False,layer=0,nosim=False,drop=.024,**k):
        J=s.J; b=s.b; w0=BW; arm=wsum(w0,'arm1','arm2','fore1','fore2','hand'); keep=(b[:,1]>J['hip'][1]-.055)&(w0[:,IX['neck']]<neck)&(wsum(w0,'thigh1','thigh2')<.9)
        if sleeves=='long': keep&=wsum(w0,'hand')<.12
        if sleeves=='short': keep&=wsum(w0,'fore1','fore2','hand')<.02; keep&=~((wsum(w0,'arm2')>.5)&(np.abs(b[:,0])>np.abs(J['armL'][0]+(J['elbowL'][0]-J['armL'][0])*.74)))
        if sleeves=='none': keep&=(wsum(w0,'arm2','fore1','fore2','hand')<.05)&(np.abs(b[:,0])<np.abs(J['armL'][0])+.012)
        u,f=cut(BF,keep); v=b[u]; w=w0[u]; am=arm[u]; fo=wsum(w,'fore1','fore2'); d=np.abs(v[:,0]);
        end=np.clip((d-(J['wristL'][0]-.075))/.05,0,1); v=v+s.n[u]*(torso*(1-am)+sleeve*am+(cuff-sleeve)*end*(sleeves=='long'))[:,None]
        v=smooth(v,f,sm,.5)
        for l in loop(f):
            if v[l][:,1].mean()<J['hip'][1]+.03 and np.abs(v[l][:,0].mean())<.03: v,f,w=extend(v,f,w,l,[(.002,drop)]*hem)
        low=np.clip((J['hip'][1]+.05-v[:,1])/.06,0,1)[:,None]; th=wsum(w,'thigh1','thigh2')[:,None]*low*.8; cols=[IX[k] for b_ in('thigh1','thigh2') for k in side(b_)]
        w=w.copy(); w[:,cols]*=1-low*.8; w[:,IX['pelvis']]+=th[:,0]
        v,f,w=subdivide(v,f,w,1)
        if open_:                                                                      # open in front: narrow at the neck, wider at the hem
            y=(J['neck'][1]-v[:,1])/(J['neck'][1]-J['hip'][1]); u,f=cut(f,~((v[:,2]>.0)&(np.abs(v[:,0])<open_[0]+(open_[1]-open_[0])*np.clip(y,0,1.2)))); v,w=v[u],w[u]
        d=np.abs(v[:,0]); nk=np.linalg.norm((v-J['neck'])*[1,1.3,1],axis=1); pin=np.clip((.125-nk)/.03,0,1)
        if sleeves=='long': pin=np.maximum(pin,np.clip((d-(J['wristL'][0]-.035))/.02,0,1))
        if rib: pin=np.maximum(pin,.9*np.clip((v[:,1].min()+.05-v[:,1])/.03,0,1))
        if nosim:
            if layer: s.under([v],f,w)
            s.split(name,[v]*3,f,w,mat); return [v]*3,f,w
        r=drape(v,f,w,s.cb,s.cf,s.cw,J,[NEUTRAL,BENT,HIGH],pin,**{**dict(grow=grow,bend=6,stiff=10,mass=.3,quality=6,selfc=False),**k}); r=[bold(x[1],f,s.bold) for x in r]
        if layer: s.under(r,f,w)
        s.split(name,r,f,w,mat); return r,f,w
    def split(s,name,r,f,w,mat):
        """the near arm apart, so it can go over what they hold; the points on the seam are shared by both"""
        a=wsum(w,'arm1','arm2','fore1','fore2','hand'); near=(a>.5)&(r[0][:,0]<0); N=[normals(x,f) for x in r]
        s.pieces.append(dict(name=name,v=np.array(r),f=f,w=w,mat=MAT[mat],part=0,hand='',near=near)); print(name,len(w),flush=True)
    # ── collars and hoods, turned around the neck ──
    def collar(s,r,f,w,prof,back=0,front=0,lumps=.006,mat='collar',gap=0,n=44,seed=3,wide=1,seat=0):
        """prof: (out, up) from the neck's edge · back: how much bigger behind · front: how much lower ahead"""
        J=s.J
        def ring(x):
            c=J['neck']+[0,.0,.0]; a=np.linspace(0,2*np.pi,n,endpoint=False); return c,a
        c,a=ring(None); rx,rz_=.078*wide,.082*wide; rng=np.random.RandomState(seed); ph=rng.rand(len(prof),4)*6.28; V=[]
        for j,(o,h) in enumerate(prof):
            bk=np.clip(-np.cos(a),0,1)**1.3; fr=np.clip(np.cos(a),0,1)**1.6
            l=lumps*(np.sin(a*5+ph[1,0]+j*.35)+.7*np.sin(a*9+ph[2,1]-j*.5)+.5*np.sin(a*3+ph[0,2]))
            R=1+0*a; x=np.sin(a)*(rx+o+back*bk*(.6+.4*np.sin(j/(len(prof)-1)*3.1))+l); z=np.cos(a)*(rz_+o+back*bk*(1+.0*j)+l)
            y=h-front*fr-back*.9*bk*(j/(len(prof)-1))*0-.030*np.cos(a)+l*.6+seat
            V.append(np.c_[x+c[0],y+c[1]-.012,z+c[2]-.004])
        V=np.vstack(V); m=len(prof); g=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(m-1) for i in range(n)]
        if gap:
            k=np.abs(np.angle(np.exp(1j*np.tile(a,m))))>gap; u,g=cut(g,k); V=V[u]
        W=np.zeros((len(V),len(B))); t=np.clip((V[:,1]-c[1])/.08,0,1)*.35; W[:,IX['chest']]=1-t; W[:,IX['neck']]=t
        V,g,W=subdivide(V,g,W,1); fr=V[:,2]>c[2]+.012
        s.pieces.append(dict(name='collar',v=np.array([V]*3),f=g,w=W,mat=MAT[mat],part=0,hand='',front=fr)); print('collar',len(V))
    # ── skin that shows ──
    def hands(s,up='hand',kinds=(('fist','fist'),('open','loose')),grow=1.06):
        """up: from where the arm shows"""
        J=s.J; cutw={'hand':wsum(BW,'hand')+wsum(BW,'fore2')*.55,'fore':wsum(BW,'hand','fore1','fore2')+wsum(BW,'arm2')*.8}[up]>.42
        if up=='fore': cutw|=wsum(BW,'arm1','arm2')>.6; cutw&=np.abs(s.b[:,0])>J['armL'][0]+(J['elbowL'][0]-J['armL'][0])*.02
        for hk,kind in kinds:
            v=fingers(s.v,kind)[:NB]
            for sd,sg in (('R',-1),('L',1)):
                u,f=cut(BF,cutw&(s.b[:,0]*sg>0)); q=v[u]; c=J['wrist'+sd]; hw=BW[u][:,IX['hand'+sd]][:,None]; q=q+(q-c)*(grow-1)*hw
                q,f,w=subdivide(q,f,BW[u],0 if up=='hand' else 0); s.add('hand'+sd+hk,[q],f,w,'skin','armR' if sd=='R' else 'handL',hk)
    def neck(s):
        u,f=cut(BF,(BW[:,IX['neck']]>.12)&(s.b[:,1]<s.J['head'][1]+.045)&(s.b[:,1]>s.J['neck'][1]-.06)&(np.abs(s.b[:,0])<.10)&(s.b[:,2]<s.J['head'][2]+.055)); s.add('neck',[s.b[u]],f,BW[u],'skin')
    def save(s,name,**meta):
        import os,pickle; os.makedirs('out',exist_ok=True); pickle.dump(dict(pieces=s.pieces,J=s.J,meta=meta),open(f'out/{name}.pkl','wb')); print('saved',name,sum(len(p['w']) for p in s.pieces),'points')
HOODUP=[(.026,-.040),(.040,-.012),(.042,.022),(.028,.044),(.010,.048),(-.004,.030),(-.006,.0)]
HERO=lambda v=.35,h=.15,m=.4: tuple([('torso/torso-vshape-incr',v),('torso/torso-scale-horiz-incr',h)]+[(f'armslegs/{k}-{b}-muscle-incr',m) for k in 'lr' for b in('upperarm-shoulder','lowerarm')])
def misael():
    s=Fighter(muscle=.65,weight=.55,height=.5,ideal=.7,extra=HERO()); s.shoes('sneaker'); s.trousers(); s.upper('jacket','top',torso=.026,sleeve=.024,hem=1); s.hide('trousers',s.J['hip'][1]-.02); return s
def christian():
    s=Fighter(muscle=.65,weight=.46,height=.52,ideal=.75,extra=HERO()); s.shoes('sneaker'); s.trousers(leg=.018); s.upper('tee','inner',torso=.011,sleeves='none',hem=1,grow=.03,layer=1,settle=14); s.hide('trousers',s.J['hip'][1]-.015)
    s.upper('jacket','top',torso=.024,sleeve=.021,hem=1,open_=(.040,.080)); return s
def daniel():
    s=Fighter(muscle=.6,weight=.52,height=.5,ideal=.65,extra=HERO()); s.shoes('boot'); s.trousers(leg=.024,cargo=True); s.upper('jacket','top',torso=.028,sleeve=.024,hem=1); s.hide('trousers',s.J['hip'][1]-.02); return s
def eduardo():
    s=Fighter(muscle=.55,weight=.42,height=.5,ideal=.7,extra=HERO(.3,.1,.3)); s.shoes('canvas'); s.trousers(leg=.018); u=s.upper('hoodie','top',torso=.024,sleeve=.024,hem=1,rib=True); s.hide('trousers',s.J['hip'][1]-.02)
    J=s.J; r_,f,w=u; y=r_[0][:,1]-J['hip'][1]; x=np.abs(r_[0][:,0]); s.pocket(r_,f,w,(r_[0][:,2]>J['hip'][2]+.03)&(y>-.01)&(y<.16)&(x<.125-.055*np.clip((y-.07)/.09,0,1)),'top',.007); return s
def nikolas():
    s=Fighter(muscle=.66,weight=.62,height=.5,ideal=.65,extra=HERO(.3,.25,.5)); s.shoes('boot'); s.trousers(leg=.024,cargo=True); s.upper('tee','inner',torso=.014,sleeve=.018,sleeves='short',hem=1,layer=1); s.hide('trousers',s.J['hip'][1]-.02)
    u=s.upper('vest','top',torso=.034,sleeves='none',hem=1,open_=(.050,.075),nosim=True,sm=30); r_,f,w=u; v=r_[0].copy(); n=normals(v,f); y=v[:,1]-s.J['hip'][1]
    v+=n*(.013*np.abs(np.sin(y/.060*np.pi))**.6-.006)[:,None]; s.pieces[-1]['v'][:]=v; return s         # quilted in rolls
def deivid():
    s=Fighter(muscle=.6,weight=.44,height=.52,ideal=.75,extra=HERO(.3,.1,.35)); s.shoes('boot'); s.trousers(leg=.022,cargo=True); s.upper('tee','top',torso=.016,sleeve=.020,sleeves='short',hem=0); return s
def caos():
    s=Fighter(muscle=1,weight=.7,height=.55,ideal=.8,extra=(('torso/torso-vshape-incr',1.2),('torso/torso-scale-horiz-incr',.9),('torso/torso-muscle-dorsi-incr',1.),('torso/torso-muscle-pectoral-incr',1.),('armslegs/l-upperarm-shoulder-muscle-incr',1.),('armslegs/l-upperarm-muscle-incr',.9),('armslegs/l-lowerarm-muscle-incr',.9),('armslegs/l-upperleg-muscle-incr',.7),('armslegs/r-upperarm-shoulder-muscle-incr',1.),('armslegs/r-upperarm-muscle-incr',.9),('armslegs/r-lowerarm-muscle-incr',.9),('armslegs/r-upperleg-muscle-incr',.7),)); J=s.J
    v=fingers(s.v,'claw')[:NB]; keep=~((BW[:,IX['neck']]>.5)&(s.b[:,1]>J['head'][1]-.035))
    for g,sg in (('R',-1),('L',1)):                                                   # hands and feet out of proportion
        for b,k in (('hand',1.45),('foot',1.22)): c=J[{'hand':'wrist','foot':'ankle'}[b]+g]; h=np.minimum(1,BW[:,IX[b+g]]*1.2)[:,None]; v=v+(v-c)*(k-1)*h*([1,1,1] if b=='hand' else [1,.0,1])
    u,f=cut(BF,keep); q,f,w=v[u],f,BW[u]; q,f,w=subdivide(q,f,w,1); n=normals(q,f); rng=np.random.RandomState(5); d=0
    for k,a in ((14,.010),(31,.006),(62,.0035)):                                      # bark: ridges that run along the body
        ph=rng.rand(6)*6.28; d=d+a*(1-2*np.abs(np.sin(q[:,0]*k+2.2*np.sin(q[:,1]*k*.31+ph[0])+ph[1])*np.cos(q[:,2]*k*.8+1.7*np.sin(q[:,1]*k*.23+ph[2])+ph[3])))
    ext=np.clip(wsum(w,'hand')*1.2,0,1); q=q+n*(d*(1-ext*.6))[:,None]; near=dict(name='body',v=np.array([q]*3),f=f,w=w,mat=MAT['hide'],part=0,hand='',near=(wsum(w,'arm1','arm2','fore1','fore2','hand')>.5)&(q[:,0]<0)); s.pieces.append(near)
    # claws: a cone at the tip of each finger and toe
    fv=np.zeros((len(V0),3)); fv[:NB]=v
    for sd in 'LR':
        for n_f in range(1,6):
            for nm,bone,ln,rad in ((f'finger{n_f}-3.{sd}','hand',.085,.0125),(f'toe{n_f}-{2 if n_f==1 else 3}.{sd}','foot',.06,.014)):
                idx=[i for i,x in WT[nm] if x>.5 and i<NB]; o=joint(s.v,nm); t0=joint(s.v,nm,'tail'); dd=s.v[idx]-o; ti=np.argsort(dd@(t0-o))[-14:]; tip=v[np.array(idx)[ti]].mean(0); bs=v[idx].mean(0); d_=n_(tip-bs) if bone=='hand' else n_(np.array([(tip-bs)[0]*.6,-.35,1.])*.1)
                a=n_(np.cross(d_,[.3,1,.2])); b_=np.cross(d_,a); R=[]; bend_=np.array([0,-1.,0])*.02 if bone=='hand' else np.array([0,-1.,0])*.012
                for i,(t_,r_) in enumerate(((-.25,1),(.1,1.05),(.45,.72),(.8,.32),(1,.03))):
                    for j in range(7): th=j/7*2*np.pi; R.append(tip+d_*ln*t_+bend_*max(0,t_)**2+(a*np.cos(th)+b_*np.sin(th))*rad*r_)
                g=[(i*7+j,i*7+(j+1)%7,(i+1)*7+(j+1)%7,(i+1)*7+j) for i in range(4) for j in range(7)]; W=np.zeros((35,len(B))); W[:,IX[bone+sd]]=1; R=np.array(R)
                if np.dot(normals(R,g)[8]-0,R[8]-R[7:14].mean(0))<0: g=[x[::-1] for x in g]
                s.add('claw',[R],g,W,'claw','armR' if (sd=='R' and bone=='hand') else 'base')
    return s
if __name__=='__main__':
    for n in sys.argv[1:]: globals()[n]().save(n)
