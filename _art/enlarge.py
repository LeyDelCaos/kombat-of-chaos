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

"""Enlarges a drawing four times: python3 enlarge.py in.png out.png, or python3 enlarge.py face for the logo's (boss.jpg -> face-4x.png, in ART).
It runs Real-ESRGAN's model for drawings, which is not part of this repository: put RealESRGAN_x4plus_anime_6B.pth, from
https://github.com/xinntao/Real-ESRGAN/releases/tag/v0.2.2.4 (BSD 3-Clause), in ART. pip install onnx onnxruntime"""
import zipfile,pickle,numpy as np,sys,os
def load(p):
    z=zipfile.ZipFile(p); root=[n for n in z.namelist() if n.endswith('data.pkl')][0][:-8]
    class S: pass
    def rebuild(st,off,size,stride,*a): return np.lib.stride_tricks.as_strided(st[off:],size,[s*st.itemsize for s in stride]).copy() if size else st[off:off+1].copy()
    class U(pickle.Unpickler):
        def find_class(s,m,n):
            if n=='_rebuild_tensor_v2': return rebuild
            if n=='OrderedDict': import collections; return collections.OrderedDict
            if n=='FloatStorage': return np.float32
            if n=='HalfStorage': return np.float16
            raise pickle.UnpicklingError(f'{m}.{n}')                # nothing else is needed, so nothing else runs
        def persistent_load(s,i): return np.frombuffer(z.read(root+'data/'+i[2]),i[1])
    d=U(z.open(root+'data.pkl')).load(); return d.get('params_ema',d.get('params',d))
def build(w,out,blocks=6):
    import onnx; from onnx import helper as h,numpy_helper as nh,TensorProto as T
    N,I=[],[]; c=[0]
    def t(): c[0]+=1; return f't{c[0]}'
    def const(v,n): I.append(nh.from_array(np.asarray(v),n)); return n
    k2=const(np.float32(.2),'k2'); sc=const(np.array([1,1,2,2],np.float32),'sc')
    def op(k,i,**a): o=t(); N.append(h.make_node(k,i,[o],**a)); return o
    def conv(x,n): return op('Conv',[x,const(w[n+'.weight'].astype(np.float32),n+'.w'),const(w[n+'.bias'].astype(np.float32),n+'.b')],kernel_shape=[3,3],pads=[1]*4)
    lr=lambda x:op('LeakyRelu',[x],alpha=.2)
    def rdb(x,p):
        f=[x]
        for i in range(1,5): f.append(lr(conv(op('Concat',f,axis=1) if len(f)>1 else x,f'{p}.conv{i}')))
        return op('Add',[op('Mul',[conv(op('Concat',f,axis=1),p+'.conv5'),k2]),x])
    f=conv('in','conv_first'); x=f
    for b in range(blocks):
        y=x
        for r in (1,2,3): y=rdb(y,f'body.{b}.rdb{r}')
        x=op('Add',[op('Mul',[y,k2]),x])
    x=op('Add',[f,conv(x,'conv_body')])
    for u in ('conv_up1','conv_up2'): x=lr(conv(op('Resize',[x,'',sc],mode='nearest',nearest_mode='floor',coordinate_transformation_mode='asymmetric'),u))
    x=conv(lr(conv(x,'conv_hr')),'conv_last'); N.append(h.make_node('Identity',[x],['out']))
    g=h.make_graph(N,'g',[h.make_tensor_value_info('in',T.FLOAT,[1,3,None,None])],[h.make_tensor_value_info('out',T.FLOAT,[1,3,None,None])],I); m=h.make_model(g,opset_imports=[h.make_opsetid('',13)]); m.ir_version=8; onnx.checker.check_model(m); onnx.save(m,out)
def enlarge(i):
    import cv2,onnxruntime as ort
    A=os.environ.get('ART','.'); m=os.path.join(A,'enlarge.onnx')
    if not os.path.exists(m): build(load(os.path.join(A,'RealESRGAN_x4plus_anime_6B.pth')),m)
    P=16; q=cv2.copyMakeBorder(i,P,P,P,P,cv2.BORDER_REFLECT)[...,::-1].astype(np.float32)/255; o=ort.InferenceSession(m,providers=['CPUExecutionProvider']).run(None,{'in':q.transpose(2,0,1)[None]})[0][0].transpose(1,2,0)[4*P:-4*P,4*P:-4*P,::-1]; return (o*255).clip(0,255).round().astype(np.uint8)
if __name__=='__main__':
    import cv2
    if sys.argv[1]=='face': from parts import art; cv2.imwrite(os.path.join(os.environ.get('ART','.'),'face-4x.png'),enlarge(art('boss')[583:1023,538:923]))
    else: cv2.imwrite(sys.argv[2],enlarge(cv2.imread(sys.argv[1])))
