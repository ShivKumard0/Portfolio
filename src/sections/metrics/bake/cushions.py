# Numbers sewn from cotton and stuffed. Glyph shape -> inflated height -> puckers and weave -> lit by one lamp.
import numpy as np, sys, os
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from numba import njit, prange
# On a phone the thread only gets in the way of reading: with the word phone the cushions are plain.
PHONE='phone' in sys.argv; os.makedirs('spr',exist_ok=True)
S=2           # output px per design px
Q=4           # mask px per design px
def contour(d,level):
    # marching squares, joined into loops
    H,W=d.shape; seg={}
    a=d-level
    def pt(i,j,i2,j2):
        t=a[i,j]/(a[i,j]-a[i2,j2]); return (i+(i2-i)*t,j+(j2-j)*t)
    b=a>0
    ys,xs=np.where((b[:-1,:-1]!=b[1:,1:])|(b[:-1,1:]!=b[1:,:-1])|(b[:-1,:-1]!=b[:-1,1:]))
    pts={}; nxt={}
    for i,j in zip(ys,xs):
        e=[]
        if b[i,j]!=b[i,j+1]: e.append((('h',i,j),pt(i,j,i,j+1)))
        if b[i,j+1]!=b[i+1,j+1]: e.append((('v',i,j+1),pt(i,j+1,i+1,j+1)))
        if b[i+1,j]!=b[i+1,j+1]: e.append((('h',i+1,j),pt(i+1,j,i+1,j+1)))
        if b[i,j]!=b[i+1,j]: e.append((('v',i,j),pt(i,j,i+1,j)))
        for n in range(0,len(e)-1,2):
            (k1,p1),(k2,p2)=e[n],e[n+1]; pts[k1]=p1; pts[k2]=p2
            nxt.setdefault(k1,[]).append(k2); nxt.setdefault(k2,[]).append(k1)
    loops=[]; seen=set()
    for k in nxt:
        if k in seen: continue
        path=[k]; seen.add(k); cur=k
        while True:
            n=[q for q in nxt[cur] if q not in seen]
            if not n: break
            cur=n[0]; seen.add(cur); path.append(cur)
        if len(path)>20: loops.append(np.array([pts[q] for q in path]))
    return loops
@njit(parallel=True,fastmath=True)
def poisson(m,it):
    h=np.zeros_like(m); g=np.zeros_like(m)
    for k in range(it):
        for i in prange(1,m.shape[0]-1):
            for j in range(1,m.shape[1]-1):
                if m[i,j]>0: g[i,j]=0.25*(h[i-1,j]+h[i+1,j]+h[i,j-1]+h[i,j+1]+1.0)
        h,g=g,h
    return h
@njit(parallel=True,fastmath=True)
def light(h,m,nx,ny,nz,N,rng):
    H,W=h.shape; sh=np.zeros_like(h); ao=np.zeros((H,W,4),np.float32)
    lx,ly,lz=-0.55,-0.66,0.62      # image space: y down
    L=(lx*lx+ly*ly+lz*lz)**.5; lx/=L; ly/=L; lz/=L
    for i in prange(H):
        for j in range(W):
            if m[i,j]<=0: continue
            acc=0.0
            for s in range(24):
                ax=lx+(rng[(i*7+s*13)%997,(j*3+s)%991]-.5)*.34; ay=ly+(rng[(i*5+s*3)%997,(j*11+s*7)%991]-.5)*.34; az=lz
                x=j+0.0; y=i+0.0; z=h[i,j]+.5; ok=1.0
                for t in range(46):
                    x+=ax*2.2; y+=ay*2.2; z+=az*2.2
                    a=int(y); b=int(x)
                    if a<0 or b<0 or a>=H or b>=W or z>90: break
                    if h[a,b]>z: ok=0.0; break
                d=ax*nx[i,j]+ay*ny[i,j]+az*nz[i,j]
                if d>0: acc+=ok*d
            sh[i,j]=acc/24
            # soft light from the room, darker where the cloth hides it; what comes from the wall is blue
            r=g=bb=0.0
            for s in range(N):
                u=rng[(i*3+s*17)%997,(j*7+s*5)%991]; v=rng[(i*13+s*7)%997,(j*5+s*23)%991]
                ph=6.28318*u; rr=v**.5; cz=(1-v)**.5
                # around the normal, near enough
                dx=rr*np.cos(ph)+nx[i,j]; dy=rr*np.sin(ph)+ny[i,j]; dz=cz*0+nz[i,j]+ (cz-0.0)
                q=(dx*dx+dy*dy+dz*dz)**.5+1e-6; dx/=q; dy/=q; dz/=q
                x=j+0.0; y=i+0.0; z=h[i,j]+.6; hit=False
                for t in range(26):
                    x+=dx*2.6; y+=dy*2.6; z+=dz*2.6
                    a=int(y); b=int(x)
                    if a<0 or b<0 or a>=H or b>=W or z>90: break
                    if h[a,b]>z: hit=True; break
                if hit: r+=.16; g+=.15; bb+=.15
                elif dy>0.45: r+=.20; g+=.20; bb+=.34     # floor cloth
                elif dz<.1: r+=.12; g+=.15; bb+=.42       # indigo wall
                elif dx>.3: r+=.33; g+=.34; bb+=.44
                else: r+=.52; g+=.52; bb+=.56
            ao[i,j,0]=r/N; ao[i,j,1]=g/N; ao[i,j,2]=bb/N
    return sh,ao
def noise(shape,sig,seed):
    n=nd.gaussian_filter(np.random.default_rng(seed).normal(size=shape),sig); return n/n.std()
def cushion(name,seed):
    im=np.asarray(Image.open(f'tex/g_{name}.png').convert('L')).astype(np.float32)/255
    m=np.zeros_like(im); 
    # fatten and round the corners, as stuffing does
    d=nd.distance_transform_edt(im>.5)-nd.distance_transform_edt(im<=.5)
    d=nd.gaussian_filter(d,1.9*Q)+1.9*Q
    wob=noise(im.shape,9*Q,seed)*.55*Q      # hand sewn
    d=d+wob*.5
    m=(d>0).astype(np.float32)
    dist=nd.distance_transform_edt(m)
    h=poisson(m.astype(np.float32),5200)
    h=np.sqrt(np.maximum(h,0))*1.75          # px at Q
    loops=[] if PHONE else contour(nd.gaussian_filter(dist,1.5),3.9*Q)
    # Sewn round the outside only: a second row round each hole made the numbers slow to read.
    near=nd.distance_transform_edt(m,return_distances=False,return_indices=True); outer=[]
    for lp in loops:
        inside=Image.new('1',(im.shape[1],im.shape[0])); ImageDraw.Draw(inside).polygon([(x,y) for y,x in lp],fill=1)
        y0,x0=lp[len(lp)//3].astype(int)
        if not inside.getpixel((int(near[1][y0,x0]),int(near[0][y0,x0]))): outer.append(lp)
    loops=outer
    H,W=m.shape; st=np.zeros((H,W),np.float32); dent=np.zeros((H,W),np.float32); thr=np.zeros((H,W,3),np.float32)
    yy,xx=np.mgrid[0:H,0:W]; rng=np.random.default_rng(seed)
    hole=np.zeros((H,W),np.float32)
    for lp in loops:
        lp=np.vstack([lp,lp[:1]]); ds=np.r_[0,np.cumsum(np.hypot(*np.diff(lp,axis=0).T))]
        T=ds[-1]; n=max(3,round(T/(8.6*Q))); 
        for k in range(n):
            a=(k+rng.uniform(-.06,.06))*T/n; b=a+T/n*.54
            p=np.array([[np.interp(x%T,ds,lp[:,0]),np.interp(x%T,ds,lp[:,1])] for x in np.linspace(a,b,5)])
            for q,(y0,x0) in enumerate((p[0],p[-1])):
                R=7*Q; sl=(slice(max(0,int(y0-R)),int(y0+R)),slice(max(0,int(x0-R)),int(x0+R)))
                r2=(yy[sl]-y0)**2+(xx[sl]-x0)**2
                dent[sl]+=np.exp(-r2/(2*(1.5*Q)**2))*1.25*Q+np.exp(-r2/(2*(3.4*Q)**2))*.7*Q
                hole[sl]=np.maximum(hole[sl],np.exp(-r2/(2*(.55*Q)**2)))
            for s in range(4):
                A,B=p[s],p[s+1]; R=3*Q
                y0,y1=sorted((A[0],B[0])); x0,x1=sorted((A[1],B[1]))
                sl=(slice(max(0,int(y0-R)),int(y1+R)),slice(max(0,int(x0-R)),int(x1+R)))
                Y=yy[sl]-A[0]; X=xx[sl]-A[1]; v=B-A; t=np.clip((Y*v[0]+X*v[1])/(v@v+1e-6),0,1)
                e=np.hypot(Y-t*v[0],X-t*v[1]); w=.52*Q
                hh=np.sqrt(np.maximum(0,1-(e/w)**2))*(1.1*Q)*(0.55+.45*np.sin(np.pi*min(1,max(0,(s+.5)/4))))
                st[sl]=np.maximum(st[sl],hh)
    puck=noise((H,W),2.2*Q,seed+5)*np.exp(-((dist-3.9*Q)/(3.4*Q))**2)*.34*Q
    fold=noise((H,W),6*Q,seed+6)*.42*Q*np.clip(dist/(8*Q),0,1)
    hh=np.maximum(h-dent*np.clip(h/(5*Q),0,1)+puck+fold,0)*m
    # edge seam: a raised fold of cloth
    hh+=np.exp(-((dist-1.1*Q)/(.8*Q))**2)*.5*Q*m
    warp=np.sin(xx*2*np.pi/(1.5*Q)+noise((H,W),8*Q,seed+7)*.7); weft=np.sin(yy*2*np.pi/(1.5*Q)+noise((H,W),8*Q,seed+8)*.7)
    weave=np.where(warp*weft>0,np.abs(warp),np.abs(weft))*.13*Q*(1+.25*noise((H,W),[.6*Q,6*Q],seed+9))
    hh+=weave*m; hh=np.maximum(hh,hh*0)+st*m
    hh=hh.astype(np.float32); hs=nd.gaussian_filter(hh,.9)
    gy,gx=np.gradient(hs); nz=1/np.sqrt(1+gx*gx+gy*gy); nx=-gx*nz; ny=-gy*nz
    R=np.random.default_rng(1).random((997,991)).astype(np.float32)
    sh,ao=light(hs/1.0,m,nx.astype(np.float32),ny.astype(np.float32),nz.astype(np.float32),40,R)
    stm=np.clip(st/(.35*Q),0,1)[...,None]
    fl=noise((H,W),.7*Q,seed+11)
    cot=np.array([.90,.865,.775])*(1+.018*noise((H,W),5*Q,seed+10)[...,None]+.012*fl[...,None])
    tw=.5+.5*np.sin((xx+yy)*2*np.pi/(1.15*Q)); red=np.array([.60,.022,.10])*(.72+.5*tw[...,None])
    alb=cot*(1-stm)+red*stm; alb*=1-.55*(hole*(1-stm[...,0]))[...,None]
    col=alb*(sh[...,None]*np.array([1.34,1.25,1.08])+ao[...,:3]*.66)
    c=1-np.exp(-col*1.55); c=np.clip(c,0,1)**(1/2.2)
    aa=np.clip(d/1.0+.5,0,1); rgb=(c*255)
    inv=nd.distance_transform_edt(m==0,return_distances=False,return_indices=True); rgb=rgb[inv[0],inv[1]]
    o=np.dstack([rgb,aa*255]).clip(0,255).astype(np.uint8)
    I=Image.fromarray(o).resize((W*S//Q,H*S//Q),Image.LANCZOS); I.save(f'spr/n{"p" if PHONE else ""}_{name}.png')
for k,n in enumerate([a for a in sys.argv[1:] if a!='phone'] or ['0','1','2','3','4','5','6','7','8','9','pc','rs','L']): cushion(n,20+k); print(n,flush=True)
