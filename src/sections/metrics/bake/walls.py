import numpy as np
from PIL import Image
from scipy import ndimage as nd
from props import *
@njit(parallel=True)
def wd(H,W,sc,sd,vert):
    o=np.zeros((H,W,3))
    for i in prange(H):
        for j in range(W):
            a,b=(i/sc,j/sc) if vert else (j/sc,i/sc)
            o[i,j,0],o[i,j,1],o[i,j,2]=wood(a,b*1.0,0.,sd)
    return o
def tone(c): return np.clip((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0,1)**(1/2.2)
Image.fromarray((tone(wd(60,2480,2,4.1,False)*.95)*255).astype(np.uint8)).save('spr/woodh.png')
Image.fromarray((tone(wd(1160,60,2,9.3,True)*.95)*255).astype(np.uint8)).save('spr/woodv.png')
# indigo handloom, a tile of 300 x 368 design px that repeats, with ikat diamonds woven in the same dye
H,W=736,600;y,x=np.mgrid[0:H,0:W]
def n(s,k): a=nd.gaussian_filter(np.random.default_rng(k).normal(size=(H,W)),s,mode='wrap');return a/a.std()
wa=np.sin(x*2*np.pi/4);we=np.sin(y*2*np.pi/4);w=np.where(wa*we>0,np.abs(wa),np.abs(we)*.85)
slub=.5*n((.7,22),1)+.5*n((26,.7),2)
k=1+.13*(w-.6)+.045*slub+.03*n(40,4)
# each weft thread slips a little, so the edges step as tied yarn does
r=np.random.default_rng(8);slip=np.repeat(r.normal(size=H//4),4)*1.5
X,Y=(x/2+slip[:,None]),y/2
def dia(cx,cy):
    px=(X-cx+37.5)%75-37.5;py=(Y-cy+46)%92-46
    px=np.round(px/3)*3;py=np.round(py/4)*4
    m=np.abs(px)/37.5+np.abs(py)/46
    return np.where(m<.20,1.,np.where(m<.42,0.,np.where(m<.66,.8,0.)))
ik=nd.gaussian_filter(dia(37.5,46),(1.0,1.6),mode='wrap')
k=k*(1+.30*ik)
c=np.array([.021,.032,.205])*k[...,None]
c+=np.clip(n((.5,3),5)-2.6,0,1)[...,None]*np.array([.02,.025,.05])
Image.fromarray((np.clip(c*1.0,0,1)**(1/2.2)*255).astype(np.uint8)).save('spr/wall.png')
# cotton for the tags
c=np.array([.86,.82,.71])*(1+.10*(w-.6)+.035*slub)[...,None]
Image.fromarray((np.clip(c,0,1)**(1/2.2)*255).astype(np.uint8)).crop((0,0,300,90)).save('spr/cotton.png')
