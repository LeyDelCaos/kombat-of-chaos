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

"""The other two faces of a head (shouting, in pain), as patches to lay over it"""
import cv2,numpy as np,moods
from moods import S
def patches(n,A,mask,view,region,f):
    """view: origin and scale the landmarks were read at · region: x0, y0, x1, y1 of the picture · f: the landmarks"""
    moods.P[n]=(*view,None); moods.F[n]=f; x0,y0,x1,y1=region; o=(x0,y0); a=cv2.resize(A[y0:y1,x0:x1],None,fx=S,fy=S,interpolation=cv2.INTER_LANCZOS4).astype(np.float32); al=np.ones(a.shape[:2],np.float32)
    t=moods.mouth(n,a,o) if not f.get('teeth') else a.copy(); sh,_=moods.drop(n,t,al,o,f['drop']); pn=moods.shut(n,t,o); R=[]
    h,w=y1-y0,x1-x0; fade=np.ones((h,w),np.float32); e=10
    for i in range(e): fade[i:h-i,i:w-i]=np.minimum(1,(i+1)/e)
    yy,xx=np.mgrid[0:h,0:w]; fade=np.clip(np.minimum.reduce([yy,xx,h-1-yy,w-1-xx])/e,0,1)
    for q in (sh,pn): B=A.copy(); B[y0:y1,x0:x1]=np.clip(cv2.resize(q,(w,h),interpolation=cv2.INTER_AREA),0,255).astype(np.uint8); R.append(B)
    return R,fade
def lettering(A,text,box,font,arch,color=(238,240,240),mirror=True):
    """sews words on a cap: box x0,y0,x1,y1 · arch: how much the middle rises"""
    from PIL import Image,ImageDraw,ImageFont
    x0,y0,x1,y1=box; f=ImageFont.truetype(font,200); b=f.getbbox(text); im=Image.new('L',(b[2]-b[0]+20,b[3]-b[1]+20),0); ImageDraw.Draw(im).text((10-b[0],10-b[1]),text,font=f,fill=255); m=np.array(im)
    if mirror: m=m[:,::-1]
    w,h=x1-x0,y1-y0; m=cv2.resize(m.copy(),(w,h),interpolation=cv2.INTER_AREA); out=np.zeros(A.shape[:2],np.float32); Y,X=np.mgrid[0:h+arch,0:w].astype(np.float32); t=(X/w-.5)*2; r=cv2.remap(m,X,Y-arch*t*t,cv2.INTER_LINEAR); out[y0:y0+h+arch,x0:x1]=r/255.
    ed=cv2.dilate(out,np.ones((3,3))); B=A*(1-ed[...,None]*.85); return (B*(1-out[...,None])+np.array(color)*out[...,None]).clip(0,255).astype(np.uint8)
