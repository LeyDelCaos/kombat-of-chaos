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

"""El Caos, from the picture of the final boss."""
import cv2,numpy as np
from parts import *
from band import Body,SRC,rim
def carve(a,p,band=46,free=None,extra=None,nocore=None):
    """the sky, the smoke and the fire around it go; the wood stays"""
    i=a.astype(int); b,g,r=i[...,0],i[...,1],i[...,2]; sky=(b+5>=r)&(i.max(2)>46)&(g<=b+14)
    if extra is not None: sky|=extra
    sky=cv2.morphologyEx(sky.astype(np.uint8),cv2.MORPH_OPEN,K(1))>0; core=cv2.erode(p.astype(np.uint8),K(band))>0; core=core&~nocore if nocore is not None else core; ou=cv2.dilate(p.astype(np.uint8),K(1))==0; walk=((sky&~core)|ou).astype(np.uint8)
    if free is not None: walk[free&p]=0
    _,lab=cv2.connectedComponents(walk,connectivity=4); ids=np.unique(lab[ou&(lab>0)]); m=p&~np.isin(lab,ids); big=(sky&p&~core).astype(np.uint8); n,l2,st,_=cv2.connectedComponentsWithStats(big); m&=~np.isin(l2,1+np.where(st[1:,4]>160)[0])
    m=cv2.morphologyEx(m.astype(np.uint8),cv2.MORPH_OPEN,K(2)); c,lab,st,_=cv2.connectedComponentsWithStats(m); return lab==1+np.argmax(st[1:,4])
def caos():
    b=Body((0,440,1456,1560),1.0,False); b.A=SRC[440:2000].copy(); A=b.A; Y=lambda q:[(x,y-440) for x,y in q]; P=lambda q:b.poly(Y(q)); i=A.astype(int); smoke=(abs(i[...,2]-i[...,0])<34)&(i.max(2)>78); fire=(i[...,2]>140)&(i[...,2]-i[...,0]>80)
    hq=[(520,488),(905,488),(908,640),(884,690),(893,760),(872,860),(852,930),(835,985),(852,1060),(862,1140),(832,1190),(792,1262),(770,1350),(720,1362),(690,1272),(640,1202),(590,1172),(594,1080),(614,990),(590,920),(568,840),(573,760),(558,700),(588,655),(560,600),(530,590)]
    hp=P(hq); hm=carve(A,hp,band=60,free=P([(540,650),(600,650),(600,1400),(560,1400),(500,700)])|P([(870,650),(910,650),(910,1400),(780,1400),(850,1000)])|P([(560,980),(880,980),(880,1400),(560,1400)]),nocore=P([(500,480),(920,480),(920,660),(870,660),(850,600),(780,565),(640,565),(600,600),(585,660),(500,660)]))
    tq=[(410,1064),(300,1045),(228,1018),(170,1000),(190,930),(150,900),(150,860),(210,860),(225,800),(215,780),(290,790),(270,740),(300,715),(350,705),(385,725),(400,690),(350,680),(330,650),(380,600),(420,570),(480,585),(520,620),(500,660),(560,640),(600,600),(870,600),(900,660),(960,640),(880,590),(890,540),(980,500),(1050,498),(1110,560),(1155,600),(1140,650),(1060,670),(1020,680),(1110,730),(1100,690),(1150,672),(1210,690),(1235,745),(1190,790),(1240,800),(1235,840),(1210,870),(1290,910),(1240,960),(1185,1005),(1100,1024),(1042,1062),(1010,1150),(975,1230),(955,1300),(960,1360),(500,1360),(492,1300),(470,1230),(425,1140)]
    tp=P(tq); tm=carve(A,tp,band=50); c=hm&tp; hole=cv2.dilate(c.astype(np.uint8),K(5)).astype(bool)&tp
    T=A.copy(); s=.5; q=quilt(cv2.resize(np.where(tm[...,None],T,0).astype(np.uint8),None,fx=s,fy=s,interpolation=cv2.INTER_AREA),cv2.resize(hole.astype(np.uint8),None,fx=s,fy=s)>0,cv2.resize((tm&~hole&P([(300,760),(1150,760),(1150,1360),(420,1360)])).astype(np.uint8),None,fx=s,fy=s)>0,11); q=cv2.resize(q,(A.shape[1],A.shape[0]),interpolation=cv2.INTER_CUBIC); k=cv2.GaussianBlur(hole.astype(np.float32),(0,0),1.2)[...,None]; T=(T*(1-k)+q*.72*k).astype(np.uint8)
    b.put('torso',T,even(tm|(hole&P([(560,640),(900,640),(900,1400),(560,1400)])),1.6),Y([(705,1500),(705,1240),(705,880)]))
    f=save('',A,even(hm,1.4),0,0,A.shape[1],A.shape[0]); soft_=cv2.GaussianBlur(cv2.erode(P(hq).astype(np.uint8),K(7)).astype(np.float32),(0,0),6); low=np.clip((np.mgrid[0:A.shape[0],0:A.shape[1]][0]-(700-440))/60,0,1); al=f[...,3]*(1-low+low*np.clip(soft_*1.6-.3,0,1)); ys,xs=np.where(al>8); x0,y0,x1,y1=xs.min(),ys.min(),xs.max()+1,ys.max()+1
    f=np.dstack([f[...,:3],al.astype(np.uint8)])[y0:y1,x0:x1]; j=Y([(705,900),(705,560)]); b.PC['head']=dict(im=f,o=(x0,y0),k=1.,w=None,j=j)
    g=f.astype(np.float32); yy,xx=np.mgrid[0:f.shape[0],0:f.shape[1]]; hot=0                                       # its eyes, lit
    for ex,ey in ((680,805),(787,805)): d=np.hypot((xx+x0-ex)/38.,(yy+y0-(ey-440))/22.); hot=np.maximum(hot,np.exp(-d*d*1.1))
    n_=np.exp(-(((xx+x0-732)/26.)**2+((yy+y0-(875-440))/34.)**2)); hot=np.maximum(hot,n_*.75)[...,None]; e=g.copy(); e[...,:3]=np.clip(g[...,:3]*(1-hot*.6)+np.array([40,150,255])*hot*(.55+.6*g[...,2:3]/255),0,255); X0,Y0,X1,Y1=600-x0,740-440-y0,870-x0,940-440-y0; b.PC['head.1']=dict(im=e[Y0:Y1,X0:X1].astype(np.uint8),o=(600,300),k=1.,w=None,j=j)
    hq2=[(498,1290),(560,1255),(850,1255),(948,1290),(965,1340),(978,1400),(930,1480),(850,1560),(790,1622),(730,1616),(690,1622),(640,1592),(560,1500),(500,1440),(482,1380),(508,1330)]
    hm2=carve(A,P(hq2),band=30,extra=None,free=P([(480,1240),(980,1240),(980,1300),(480,1300)])); beard=hm&P(hq2); H=np.where(beard[...,None],quilt(A,cv2.dilate(beard.astype(np.uint8),K(5)).astype(bool)&P(hq2),P(hq2),13),A) if beard.any() else A; b.put('hips',H,even(hm2,3),Y([(705,1500),(705,1240)]))
    lq=[(850,1450),(960,1385),(992,1425),(1035,1470),(1070,1510),(1080,1600),(1086,1690),(1098,1750),(1090,1800),(1090,1840),(1078,1880),(1060,1908),(1035,1890),(1010,1914),(985,1895),(955,1912),(930,1885),(905,1900),(893,1860),(884,1830),(882,1790),(858,1700),(818,1640),(792,1602),(800,1520)]
    lm=ink_edge(A,P(lq),band=9,lum=74,free=P([(780,1380),(960,1380),(900,1470),(840,1600),(780,1600)])|P([(870,1890),(1150,1890),(1150,1930),(870,1930)])); t=np.clip((np.mgrid[0:A.shape[0],0:A.shape[1]][0]-(1690-440))/150,0,1)[...,None]; L=np.clip(A*(1+t*(np.array([1.5,1.18,.80])-1)),0,255).astype(np.uint8); b.put('leg',rim(L,even(lm,2),5),even(lm,2),Y([(890,1490),(985,1700),(985,1905)]),side=True)
    sq=[(206,930),(330,930),(420,980),(424,1080),(398,1122),(302,1192),(256,1222),(222,1262),(120,1262),(92,1190),(108,1122),(148,1080),(178,1040),(192,985)]
    b.put('sleeve',A,even(carve(A,P(sq),band=26,free=P([(190,900),(440,900),(440,1010),(190,960)])),2),Y([(330,930),(185,1180)]))
    rq=[(108,1112),(150,1092),(242,1158),(258,1210),(278,1280),(298,1340),(302,1368),(342,1383),(378,1408),(388,1470),(378,1538),(355,1504),(340,1464),(302,1444),(268,1478),(244,1500),(274,1560),(314,1602),(250,1600),(240,1606),(275,1632),(284,1654),(210,1664),(150,1660),(112,1624),(92,1560),(102,1480),(96,1400),(82,1330),(76,1280),(70,1240),(46,1192),(52,1165),(86,1208),(94,1160),(80,1080),(92,1050),(110,1088)]
    rp=P(rq); fr=P([(100,1080),(260,1130),(260,1200),(180,1180),(110,1160)]); rm=carve(A,rp,band=16,free=fr,extra=smoke,nocore=P([(180,1440),(330,1440),(330,1620),(180,1620)])); b.put('rear',A,even(rm,1.8),Y([(180,1175),(172,1400)]))
    lq2=[(1180,1100),(1240,1052),(1300,1040),(1322,955),(1340,962),(1348,1010),(1352,1062),(1378,1040),(1400,1052),(1398,1130),(1374,1172),(1390,1260),(1384,1330),(1394,1420),(1384,1500),(1332,1534),(1290,1548),(1232,1540),(1268,1516),(1312,1488),(1280,1502),(1206,1503),(1258,1470),(1276,1428),(1230,1444),(1186,1456),(1228,1390),(1222,1342),(1180,1312),(1142,1332),(1112,1362),(1106,1424),(1082,1380),(1082,1320),(1098,1288),(1150,1268),(1202,1248),(1180,1210),(1168,1160)]
    b.put('lead',A,even(carve(A,P(lq2),band=16,free=P([(1160,1080),(1320,1030),(1330,1070),(1200,1130)]),extra=smoke,nocore=P([(1090,1320),(1290,1320),(1290,1530),(1150,1520)])),1.8),Y([(1255,1115),(1275,1300)]))
    cq=[(96,1420),(240,1400),(345,1385),(378,1408),(388,1470),(378,1538),(355,1504),(340,1464),(302,1444),(268,1478),(244,1500),(274,1560),(314,1602),(250,1600),(240,1606),(275,1632),(284,1654),(210,1664),(150,1660),(112,1624),(92,1560),(102,1480)]
    b.put('boot',A,even(carve(A,P(cq),band=14,free=P([(90,1380),(360,1380),(360,1425),(90,1440)]),extra=smoke,nocore=P([(180,1440),(330,1440),(330,1620),(180,1620)])),1.8),Y([(150,1440),(232,1650)]))
    return b,dict(lead=(1075,470),rear=(335,480),hair=9999,eyes=20,look=0,under=1,bare=1,low=52,span=250,head=1.1,bone=dict(low=64,high=84,arm=70,fore=56,thigh=72,shin=66,sole=24,hips=42))
