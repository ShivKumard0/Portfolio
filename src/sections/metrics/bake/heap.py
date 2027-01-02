# Lets thirteen offcuts fall into the bin and settle, then the seven that were saved on top of them.
import numpy as np, math, sys, json
from numba import njit
@njit(fastmath=True)
def box2(x,y,a,b,r):
    x=abs(x)-a+r;y=abs(y)-b+r;u=max(x,0.);v=max(y,0.)
    return math.sqrt(u*u+v*v)+min(max(x,y),0.)-r
@njit(fastmath=True)
def smin(a,b,k):
    h=max(k-abs(a-b),0.)/k
    return min(a,b)-h*h*k*.25
@njit(fastmath=True)
def beam(x,y,z,L):
    f=box2(x,abs(y)-10.9,22.,2.6,.7); w=box2(x,y,3.2,12.,.1)
    d=smin(f,w,4.5); q=abs(z)-L*.5
    return min(max(d,q),0.)+math.sqrt(max(d,0.)**2+max(q,0.)**2)-.25
def surf(L):
    P=[]
    for z in np.linspace(-L/2,L/2,max(3,int(L/5)+1)):
        for x in np.linspace(-22,22,10):
            for y in (-13.5,13.5,-8.3,8.3): P.append((x,y,z))
        for y in np.linspace(-8,8,4):
            for x in (-3.2,3.2): P.append((x,y,z))
    return np.array(P)
@njit(fastmath=True)
def world(P,c1,s1,c2,s2):
    O=np.empty_like(P)
    for i in range(len(P)):
        e,g,b=P[i]; a=e*c2-g*s2; dy=e*s2+g*c2; O[i,0]=a*c1-b*s1; O[i,1]=dy; O[i,2]=a*s1+b*c1
    return O
@njit(fastmath=True)
def clear(Q,x,y,z,A,n):      # smallest gap between the points of one and the bodies of the others
    m=1e9
    for i in range(len(Q)):
        px,py,pz=Q[i,0]+x,Q[i,1]+y,Q[i,2]+z
        for k in range(n):
            dx,dy,dz=px-A[k,0],py-A[k,1],pz-A[k,2]
            a=dx*A[k,5]+dz*A[k,6];b=-dx*A[k,6]+dz*A[k,5];e=a*A[k,7]+dy*A[k,8];g=-a*A[k,8]+dy*A[k,7]
            d=beam(e,g,b,A[k,4])
            if d<m: m=d
    return m
@njit(fastmath=True)
def back(S,ns,x,y,z,c1,s1,c2,s2,L,n):
    m=1e9
    for k in range(n):
        for i in range(ns[k]):
            dx,dy,dz=S[k,i,0]-x,S[k,i,1]-y,S[k,i,2]-z
            a=dx*c1+dz*s1;b=-dx*s1+dz*c1;e=a*c2+dy*s2;g=-a*s2+dy*c2
            d=beam(e,g,b,L)
            if d<m: m=d
    return m
WX,WZ=66.,29.;FL=34.
# How long each offcut is, and how it leans, degrees. The saved ones lie nearly straight, as their picture does.
LONG=[46.,26.,58.,24.,40.,30.,20.,60.,24.,44.,18.,36.,22.]
LEAN=[5,-38,3,52,-14,34,-58,-4,-30,16,44,-22,-9]
SAVED=[-7,6,5,-9,-4,7,-6]
def drop(rng,A,S,ns,n,L,yaw,roll,x,z):
    P=surf(L);c1,s1,c2,s2=math.cos(yaw),math.sin(yaw),math.cos(roll),math.sin(roll);Q=world(P,c1,s1,c2,s2)
    lo,hi=Q.min(0),Q.max(0)
    x=min(WX-hi[0],max(-WX-lo[0],x));z=min(WZ-hi[2],max(-WZ-lo[2],z))
    if hi[0]-lo[0]>2*WX or hi[2]-lo[2]>2*WZ: return None
    y=340.;floor=FL-lo[1]
    while True:
        if y<=floor: y=floor;break
        g=min(clear(Q,x,y,z,A,n),back(S,ns,x,y,z,c1,s1,c2,s2,L,n)) if n else 1e9
        if g<.4: break
        y-=max(.5,min(g,1e9 if not n else g)*.9) if g<1e8 else 999
        y=max(y,floor)
    return y,x,z,Q,(c1,s1,c2,s2),hi[1]
def heap(seed,show=False):
    rng=np.random.default_rng(seed);A=np.zeros((20,11));S=np.zeros((20,900,3));ns=np.zeros(20,np.int64)
    for i in range(20):
        new=i>=13;best=None
        for t in range(70 if not new else 50):
            if best is None or t<(35 if not new else 25):
                if new: L=46.;yaw=math.radians(12);roll=math.radians(SAVED[i-13]+rng.uniform(-2,2));x=(-34 if i%2 else 34)+rng.uniform(-5,5);z=rng.uniform(-2,4)
                else:
                    L=LONG[i];yaw=math.radians(rng.uniform(66,96) if L>56 else rng.uniform(-30,40));roll=math.radians(LEAN[i]+rng.uniform(-5,5));x=rng.uniform(-60,60);z=rng.uniform(-20,20)
            else: # shake it a little where it lies
                _,x,z,L,yaw,roll=best[1];x+=rng.normal()*5;z+=rng.normal()*4;roll+=rng.normal()*.03;yaw+=rng.normal()*.08 if not new else 0
                if new: roll=max(-.25,min(.25,roll))
            r=drop(rng,A,S,ns,i,L,yaw,roll,x,z)
            if r is None: continue
            y,x,z,Q,cs,hi=r;score=y+hi*.6
            if best is None or score<best[0]: best=(score,(y,x,z,L,yaw,roll),Q,cs)
        _,(y,x,z,L,yaw,roll),Q,cs=best
        A[i]=[x,y,z,0,L,*cs,i*2.9+1,rng.uniform(.62,.95)];S[i,:len(Q)]=Q+[x,y,z];ns[i]=len(Q)
    return A
if __name__=='__main__':
    out=[]
    for s in range(int(sys.argv[1])):
        A=heap(s);top13=max(A[:13,1]);top=A[:,1].max();out.append((top,top13,s));print(s,round(top),round(top13),flush=True)
    print(sorted(out)[:6])
