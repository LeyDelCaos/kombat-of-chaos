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

"""Hems, cuffs and packing: python3 pack.py <id> ...  (out/<id>.pkl -> assets/fighters/<id>.bin)

The file is gzip: a JSON line with the joints and the parts, then the numbers, as assets/js/body.js reads them.
"""
import os,sys,pickle,json,gzip,numpy as np
from human import B,IX,n_
from cloth import smooth,edges,normals,subdivide
from dress import loop,MAT
O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../assets/fighters/')
def round_(x,k,n):
    """smooths a closed line of points, along itself"""
    for _ in range(n): x=x*(1-k)+(np.roll(x,1,0)+np.roll(x,-1,0))*k/2
    return x
def finish(d):
    """hems and cuffs: every edge evened out, and a band of cloth sewn on it"""
    J=d['J']; new=[]; d['pieces']=[p for p in d['pieces'] if p['name'] not in('pocket',)]                  # under the shirt
    for p in d['pieces']:                                                             # the neck, up to where the head begins
        if p['name']=='neck': p['f']=[q for q in p['f'] if all(p['v'][0][i,1]<J['head'][1]-.034+max(0,-(p['v'][0][i,2]-J['head'][2]))*.5 for i in q)]
    names={p['name'] for p in d['pieces']}
    for p in d['pieces']:                                                             # what a coat hides, and the arm inside a short sleeve
        v=p['v'][0]
        if p['name']=='tee' and 'vest' in names:                                      # the front, the shoulders and under the arms
            ok=((v[:,2]>J['hip'][2]+.03)&(np.abs(v[:,0])<.105))|(v[:,1]>J['armL'][1]-.17); f=[tuple(q) for q in p['f']]; low=np.clip((J['armL'][1]-.05-v[:,1])/.04,0,1)*np.clip((np.abs(v[:,0])-.058)/.03,0,1)
            p['v']=np.array([x-normals(x,f)*(.022*low)[:,None] for x in p['v']]); p['f']=[q for q in p['f'] if all(ok[i] for i in q)]; p['cut']=True
        if p['name']=='tee' and 'jacket' in names:                                    # drawn in, away from the coat
            t=np.clip((np.abs(v[:,0])-.10)/.06,0,1); t=np.maximum(t,np.clip((J['hip'][2]+.02-v[:,2])/.05,0,1)); f=[tuple(q) for q in p['f']]; p['v']=np.array([x-normals(x,f)*(.016*t)[:,None] for x in p['v']]); p['cut']=True
        if p['name'].startswith('hand') and 'tee' in names and 'jacket' not in names:
            sd='L' if v[:,0].mean()>0 else 'R'; ax=J['elbow'+sd]-J['arm'+sd]; t=((v-J['arm'+sd])@ax)/(ax@ax); p['f']=[q for q in p['f'] if all(t[i]>.05 for i in q)]
            p['v']=p['v']-(normals(v,[tuple(q) for q in p['f']])*(.023*np.clip((.82-t)/.20,0,1))[:,None])[None]
    for p in d['pieces']:
        if p['name'] not in('jacket','hoodie','tee','vest','trousers') : continue
        f=[tuple(q) for q in p['f']]; ls=[l for l in loop(f) if len(l)>12]; rib=p['name']=='hoodie'
        for l in ls:
            near_=np.zeros(p['v'].shape[1]); near_[l]=1; e=np.array(list(edges(f)))
            for _ in range(4): m=near_.copy(); np.maximum.at(m,e[:,0],near_[e[:,1]]*.75); np.maximum.at(m,e[:,1],near_[e[:,0]]*.75); near_=m
            for k in range(3):
                v=p['v'][k]; v[l]=round_(v[l],.7,14); p['v'][k]=smooth(v,f,8,.6,pin=1-near_)
        if p['name']=='trousers': p['v']=np.array([smooth(v,f,3,.45) for v in p['v']])
        for l in ls:
            c=p['v'][0][l].mean(0); x=abs(c[0]); low=c[1]<J['hip'][1]+.04
            if (len(ls)<3 and p['name'] in('jacket','vest')) or (p.get('cut') and x<.15 and not low): continue                      # an open coat keeps its edge
            if p['name']=='trousers':
                if c[1]>J['kneeR'][1]: continue
                axis=np.array([0,-1.,0]); rows=((-.002,-.004),(.0045,0),(.005,.010),(.004,.018),(-.003,.020))
            elif x>.15: sd='L' if c[0]>0 else 'R'; short=x<J['elbowL'][0]+.02; axis=n_(J['wrist'+sd]-J['elbow'+sd]) if not short else n_(J['elbow'+sd]-J['arm'+sd]); rows=((-.002,-.003),(.003,0),(.003,.010),(-.003,.011)) if short else ((-.003,-.006),(.006,-.002),(.007,.012),(.005,.030),(-.004,.034))
            elif low: axis=np.array([0,-1.,0]); rows=((-.002,-.004),(.003,0),(.003,.009),(-.003,.010)) if p['name']=='tee' else ((-.004,-.008),(.007,-.003),(.009,.016),(.003,.044),(-.008,.047)) if rib else ((-.003,-.006),(.006,-.002),(.007,.014),(.003,.028),(-.005,.030))
            else: continue
            m=len(l); V=[]
            for k in range(3):
                q=p['v'][k][l]; r=q-q.mean(0); r-=axis*(r@axis)[:,None]; r/=np.maximum(np.linalg.norm(r,axis=1,keepdims=True),1e-6); V.append(np.vstack([q+r*o+axis*a for o,a in rows]))
            g=[(i*m+(j+1)%m,i*m+j,(i+1)*m+j,(i+1)*m+(j+1)%m) for i in range(len(rows)-1) for j in range(m)]; N=normals(V[0],g); c0=V[0][m:2*m];
            if ((N[m:2*m])*(c0-c0.mean(0))).sum()<0: g=[q[::-1] for q in g]
            w=round_(p['w'][l],.6,6); w=np.vstack([w]*len(rows)); mat=p['mat'] if p['name'] in('tee','trousers') else MAT['trim']
            new.append(dict(name='band',v=np.array(V),f=g,w=w,mat=mat,part=1 if (x>.15 and c[0]<0) else 0,hand=''))
    d['pieces']+=new
    if not any(p['name'].startswith('outsole') for p in d['pieces']): return
    lo=min(p['v'][0][:,1].min() for p in d['pieces'] if p['name'].startswith('outsole')); up=max(p['v'][0][:,1].max() for p in d['pieces'] if p['name'].startswith('upper'))
    d['pieces']=[p for p in d['pieces'] if not(up-lo>.18 and p['name']=='band' and p['mat']==MAT['pants'])]
    for p in d['pieces']:
        if p['name']=='trousers' or (p['name']=='band' and p['mat']==MAT['pants']):
            for k in range(3):
                v=p['v'][k]
                if up-lo>.18:                                                         # into the boots
                    t=np.clip((up+.012-v[:,1])/.045,0,1); t=t*t*(3-2*t)
                    for sd in 'LR': m=(p['v'][0][:,0]>0)==(sd=='L'); c=J['ankle'+sd]+(J['knee'+sd]-J['ankle'+sd])*np.clip((v[:,1]-J['ankle'+sd][1])/(J['knee'+sd][1]-J['ankle'+sd][1]),0,1)[:,None]; q=c-v; q[:,1]=0; v+=q*(.42*t*m)[:,None]
                else: y=v[:,1]; m=lo+.022; v[:,1]=np.where(y<m+.02,m+.02*np.exp((y-m-.02)/.02),y)
ARGS={}
def args(n):
    """the body each one was given in dress.py"""
    import dress
    got={}
    class Stop(Exception): pass
    class Spy:
        def __init__(s,**k): got.update(k); raise Stop
    keep=dress.Fighter; dress.Fighter=Spy
    try: getattr(dress,n)()
    except Stop: pass
    dress.Fighter=keep; return got
COLLARS=dict(                                                                         # (out, up) from the neck's edge
 misael=dict(prof=[(.030,-.045),(.044,-.018),(.050,.010),(.042,.030),(.026,.036),(.012,.022),(.006,.0)],back=.045,front=.026,lumps=.003),
 christian=dict(prof=[(.026,-.045),(.036,-.020),(.036,.006),(.046,.016),(.062,-.008),(.066,-.030)],back=.012,front=.03,lumps=.001,gap=.42),
 daniel=dict(prof=[(.030,-.045),(.044,-.018),(.048,.008),(.036,.024),(.018,.022),(.008,.0)],back=.03,front=.028,lumps=.003),
 eduardo=dict(prof=[(.030,-.045),(.042,-.018),(.046,.006),(.034,.020),(.016,.018),(.008,.0)],back=.03,front=.026,lumps=.003),
 nikolas=dict(prof=[(.028,-.040),(.040,-.012),(.044,.016),(.036,.032),(.022,.030),(.016,.004)],back=.006,front=.034,lumps=.001,gap=.5),
 deivid=dict(prof=[(.020,-.040),(.022,-.030),(.018,-.024),(.012,-.026)],back=.0,front=.030,lumps=.0,mat='trim'))
def trim(n,d):
    """head, hands and collar, which need no draping"""
    from dress import Fighter
    import heads
    a=args(n); s=Fighter(**a); s.shoes(dict(misael='sneaker',christian='sneaker',eduardo='canvas').get(n,'boot')); d['pieces']=[p for p in d['pieces'] if p['name'][:-1] not in('upper','cap','outsole','midsole','laces')]; s.hands('fore' if n in('nikolas','deivid') else 'hand',grow=1.20); s.collar(None,None,None,**COLLARS[n])
    def add(name,vs,f,w,mat): vs=[np.asarray(x) for x in vs]; vs=vs*3 if len(vs)==1 else vs; s.pieces.append(dict(name=name,v=np.array(vs),f=[tuple(q) for q in f],w=np.asarray(w),mat=MAT[mat],part=0,hand='',head=True))
    h=heads.Head(n,a,add); heads.WHO[n](h); d['pieces']+=s.pieces; e=h.eye; q=lambda x,y: float(h.mark(x,y)[1])
    d['face']=dict(k=heads.BIG,eye=[float(e[0]),float(e[1])],nose=q(0,.7655),mouth=q(0,.7462),chin=q(0,.7000),brow=q(.030,.8165),top=q(0,.8900))
def pack(n):
    os.makedirs(O,exist_ok=True)
    d=pickle.load(open(f'out/{n}.pkl','rb'));
    if n!='caos': trim(n,d)
    finish(d); V=[];W=[];M=[];G={}
    c=d['J']['hip']; base=0
    for p in d['pieces']:
        k=len(p['w']); V.append(p['v']-c); W.append(p['w']); M.append(np.full(k,p['mat'],np.uint8))
        for i,q in enumerate(p['f']):
            part=p['part']
            if 'near' in p and all(p['near'][a] for a in q): part=1
            if 'front' in p and all(p['front'][a] for a in q): part=2
            G.setdefault((part,p['hand']),[]).append([a+base for a in q]+([q[-1]+base] if len(q)==3 else []))
        base+=k
    V=np.concatenate(V,1); W=np.vstack(W); M=np.concatenate(M)
    o=np.argsort(-W,1)[:,:4]; w=np.take_along_axis(W,o,1); w/=w.sum(1,keepdims=True); q=np.round(w*255).astype(int); q[:,0]+=255-q.sum(1); o[q==0]=0
    pos=np.round(V[0]*20000).astype(np.int16); D=[np.clip(np.round((V[i]-V[0])*500),-127,127).astype(np.int8) for i in (1,2)]
    print(n,'clipped',[(np.abs(V[i]-V[0])>.254).any(1).sum() for i in(1,2)],'of',len(M))
    I=[];gs=[]
    for (part,hand),fs in sorted(G.items()): gs.append([part,hand,len(fs)]); I.append(np.array(fs,int).ravel())
    I=np.concatenate(I); dl=np.diff(I.reshape(-1,4),axis=0,prepend=0).T.ravel()                         # each corner against the same one of the face before
    delta=lambda a: np.diff(a.astype(int),axis=0,prepend=0).T
    bufs=[delta(pos).astype(np.int16).tobytes(),delta(D[0]).astype(np.int8).tobytes(),delta(D[1]).astype(np.int8).tobytes(),o.astype(np.uint8).T.tobytes(),q.astype(np.uint8).T.tobytes(),M.tobytes(),dl.astype(np.int32).view(np.uint8).reshape(-1,4).T.tobytes()]
    J={k:[round(float(x),4) for x in v-c] for k,v in d['J'].items()}
    lo=min(float((p['v'][0]-c)[:,1].min()) for p in d['pieces'] if p['name']!='claw'); F_=d.get('face'); F_=F_ and {k:(round(x,4) if k=='k' else [round(x[0],4),round(x[1]-float(c[1]),4)] if k=='eye' else round(x-float(c[1]),4)) for k,x in F_.items()}; h=json.dumps(dict(n=len(M),f=len(I)//4,groups=gs,joints=J,floor=round(lo,4),face=F_),separators=(',',':')).encode()
    raw=len(h).to_bytes(4,'little')+h+b''.join(bufs); z=gzip.compress(raw,9,mtime=0); open(O+n+'.bin','wb').write(z); print(n,len(raw)//1024,'KB ->',len(z)//1024,'KB')
if __name__=='__main__':
    for n in sys.argv[1:]: pack(n)
