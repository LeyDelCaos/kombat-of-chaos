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

"""Clothes cut from the body, sewn bigger than it, and left to fall on it with Blender's cloth"""
import bpy,numpy as np
from human import *
def mesh_arrays(o):
    dg=bpy.context.evaluated_depsgraph_get(); e=o.evaluated_get(dg); m=e.to_mesh(); v=np.empty(len(m.vertices)*3); m.vertices.foreach_get('co',v); f=[tuple(p.vertices) for p in m.polygons]
    e.to_mesh_clear(); return v.reshape(-1,3),f
def cut(faces,keep):
    """the faces whose corners are all kept, with new numbers"""
    fs=[f for f in faces if all(keep[i] for i in f)]; u=sorted({i for f in fs for i in f}); ix={a:i for i,a in enumerate(u)}
    return np.array(u),[tuple(ix[i] for i in f) for f in fs]
def normals(v,f):
    n=np.zeros_like(v)
    for k in (3,4):
        q=np.array([x for x in f if len(x)==k])
        if len(q)==0: continue
        c=np.cross(v[q[:,2]]-v[q[:,0]],v[q[:,(3 if k==4 else 1)]]-v[q[:,1 if k==4 else 0]]) if k==4 else np.cross(v[q[:,1]]-v[q[:,0]],v[q[:,2]]-v[q[:,0]])
        for j in range(k): np.add.at(n,q[:,j],c)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
def edges(f):
    e={}
    for q in f:
        for a,b in zip(q,q[1:]+q[:1]): k=(min(a,b),max(a,b)); e[k]=e.get(k,0)+1
    return e
def smooth(v,f,n,a=.5,pin=None,lock=True):
    e=edges(f); E=np.array(list(e)); c=np.zeros(len(v)); np.add.at(c,E[:,0],1); np.add.at(c,E[:,1],1)
    bd={i for k,x in e.items() if x==1 for i in k} if lock else set(); w=np.full(len(v),a); w[list(bd)]=0
    if pin is not None: w*=1-pin
    for _ in range(n):
        s=np.zeros_like(v); np.add.at(s,E[:,0],v[E[:,1]]); np.add.at(s,E[:,1],v[E[:,0]]); v=v+(s/np.maximum(c,1)[:,None]-v)*w[:,None]
    return v
def subdivide(v,f,w,n=1):
    """Catmull-Clark, weights included"""
    for _ in range(n):
        e=list(edges(f).items()); ei={k:i for i,(k,_) in enumerate(e)}; nv=len(v); nf=len(f); X=np.c_[v,w]
        fc=np.array([X[list(q)].mean(0) for q in f]); E=np.array([k for k,_ in e]); cnt=np.array([c for _,c in e]); em=(X[E[:,0]]+X[E[:,1]])/2
        fs=np.zeros((len(e),X.shape[1])); ef=[]
        for i,q in enumerate(f):
            for a,b in zip(q,q[1:]+q[:1]): j=ei[(min(a,b),max(a,b))]; fs[j]+=fc[i]
        ep=np.where((cnt==2)[:,None],(em*2+fs)/4,em)
        F_=np.zeros_like(X); nfv=np.zeros(nv); R_=np.zeros_like(X); ne=np.zeros(nv); B_=np.zeros_like(X); nb=np.zeros(nv)
        for i,q in enumerate(f):
            for a in q: F_[a]+=fc[i]; nfv[a]+=1
        for c in (0,1): np.add.at(R_,E[:,c],em); np.add.at(ne,E[:,c],1)
        bd=cnt==1
        for c in (0,1): np.add.at(B_,E[bd,c],em[bd]); np.add.at(nb,E[bd,c],1)
        n_e=np.maximum(ne,1)[:,None]; vp=(F_/np.maximum(nfv,1)[:,None]+2*R_/n_e+(n_e-3)*X)/n_e; isb=nb>0; vp[isb]=(B_[isb]/np.maximum(nb[isb],1)[:,None]+X[isb])/2
        X=np.vstack([vp,ep,fc]); g=[]
        for i,q in enumerate(f):
            k=len(q)
            for j in range(k):
                a,b,z=q[j],q[(j+1)%k],q[j-1]; g.append((a,nv+ei[(min(a,b),max(a,b))],nv+len(e)+i,nv+ei[(min(a,z),max(a,z))]))
        f=g; v=X[:,:3]; w=X[:,3:]
    return v,f,w/np.maximum(w.sum(1,keepdims=True),1e-9)
def obj(name,v,f):
    m=bpy.data.meshes.new(name); m.from_pydata([tuple(x) for x in v],[],[list(q) for q in f]); m.update(); o=bpy.data.objects.new(name,m); bpy.context.scene.collection.objects.link(o); return o
def animate(o,frames):
    """frames: [(frame, vertices)]: the mesh goes in a straight line between each"""
    o.shape_key_add(name='b',from_mix=False)
    for i,(fr,v) in enumerate(frames):
        k=o.shape_key_add(name=f'k{i}',from_mix=False); k.data.foreach_set('co',np.asarray(v,dtype=np.float32).ravel())
        for q,x in ([(frames[i-1][0],0)] if i else [])+[(fr,1)]+([(frames[i+1][0],0)] if i+1<len(frames) else []): k.value=x; k.keyframe_insert('value',frame=q)
    ad=o.data.shape_keys.animation_data
    try: cs=ad.action.fcurves
    except AttributeError: cs=ad.action.layers[0].strips[0].channelbag(ad.action_slot).fcurves
    for c in cs:
        for p in c.keyframe_points: p.interpolation='LINEAR'
def mixp(a,b,t): a={**REST,**a}; b={**REST,**b}; return {k:a[k]+(b[k]-a[k])*t for k in REST}
def drape(g,gf,gw,body,bf,bw,J,poses,pin,grow=.06,stiff=8,bend=.4,mass=.25,move=22,settle=20,quality=7,dist=.004,selfc=True,air=1.5,press=0,verbose=True):
    """poses: the ones to stop at, in order. Returns the cloth at each, brought back to the rest shape"""
    import time; t0=time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.gravity=(0,-9.8,0); sc.render.fps=24
    keys=[(1,poses[0])]; fr=1+settle*2; keys.append((fr,poses[0])); stops=[fr]
    for a,b in zip(poses,poses[1:]):
        for i in range(1,8): keys.append((fr+round(move*i/7),mixp(a,b,i/7)))
        fr+=move; keys.append((fr+settle,b)); fr+=settle; stops.append(fr)
    TS=[(k,solve(p,J)) for k,p in keys]
    bo=obj('body',skin(body,bw,TS[0][1]),bf); animate(bo,[(k,skin(body,bw,T)) for k,T in TS])
    c=bo.modifiers.new('c','COLLISION'); bo.collision.thickness_outer=dist; bo.collision.cloth_friction=12; bo.collision.damping=.6
    go=obj('cloth',skin(g,gw,TS[0][1]),gf); animate(go,[(k,skin(g,gw,T)) for k,T in TS])
    vg=go.vertex_groups.new(name='pin')
    for i,x in enumerate(pin):
        if x>0: vg.add([i],float(x),'REPLACE')
    m=go.modifiers.new('cloth','CLOTH'); s=m.settings; s.quality=quality; s.mass=mass; s.air_damping=air
    s.tension_stiffness=s.compression_stiffness=stiff; s.shear_stiffness=stiff*.6; s.bending_stiffness=bend; s.tension_damping=s.compression_damping=8; s.shear_damping=8; s.bending_damping=.6
    s.vertex_group_mass='pin'; s.pin_stiffness=1; s.shrink_min=-grow
    if press: s.use_pressure=True; s.uniform_pressure_force=press
    cs=m.collision_settings; cs.use_collision=True; cs.distance_min=dist; cs.collision_quality=3; cs.use_self_collision=selfc; cs.self_distance_min=.003; cs.self_friction=8
    m.point_cache.frame_start=1; m.point_cache.frame_end=fr; sc.frame_start=1; sc.frame_end=fr; out=[]
    for q in range(1,fr+1):
        sc.frame_set(q)
        if q in stops:
            v,_=mesh_arrays(go); T=TS[[k for k,_ in keys].index(q)][1]; out.append((v,skin(v,gw,T,True)))
    if verbose: print('drape',len(g),'verts',fr,'frames',round(time.time()-t0),'s',flush=True)
    return out
NEUTRAL=dict(lean=0,chest=0,fa=14,fb=26,na=-2,nb=16,ft=7,fs=1,nt=-7,ns=-9,nf=0)
BENT=dict(lean=8,chest=8,fa=50,fb=135,na=8,nb=125,ft=58,fs=-22,nt=-6,ns=-58,nf=-20)
HIGH=dict(lean=0,chest=0,fa=150,fb=165,na=150,nb=165,ft=98,fs=-14,nt=-22,ns=-34)
