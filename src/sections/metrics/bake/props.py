# The props: distance fields traced under one lamp, one camera for all (long lens, 14 degrees above the shelf).
# usage: python props.py name [spp]   -> spr/<name>.png at 2 px per design px, with spr/meta.json giving each anchor
import numpy as np, sys, json, os, math, time
from PIL import Image
from numba import njit, prange
from heap import heap
S=2
E=math.radians(14); CE,SE=math.cos(E),math.sin(E)
F=dict(fastmath=True,inline='never')
@njit(fastmath=True)
def hsh(x,y,z):
    n=(x*374761393+y*668265263+z*2147483647+1013)&0xffffffff
    n=((n^(n>>13))*1274126177)&0xffffffff
    return ((n^(n>>16))&0xffff)/65535.0
@njit(fastmath=True)
def ns(x,y,z):
    i=math.floor(x);j=math.floor(y);k=math.floor(z);a=x-i;b=y-j;c=z-k
    i=int(i);j=int(j);k=int(k);a=a*a*(3-2*a);b=b*b*(3-2*b);c=c*c*(3-2*c)
    v=0.0
    for p in range(2):
        for q in range(2):
            for r in range(2):
                v+=(a if p else 1-a)*(b if q else 1-b)*(c if r else 1-c)*hsh(i+p,j+q,k+r)
    return v*2-1
@njit(fastmath=True)
def fbm(x,y,z): return ns(x,y,z)*.55+ns(x*2.1+7,y*2.1,z*2.1)*.3+ns(x*4.3,y*4.3+3,z*4.3)*.15
@njit(fastmath=True)
def box(x,y,z,a,b,c,r):
    x=abs(x)-a+r;y=abs(y)-b+r;z=abs(z)-c+r
    u=max(x,0.);v=max(y,0.);w=max(z,0.)
    return math.sqrt(u*u+v*v+w*w)+min(max(x,y,z),0.)-r
@njit(fastmath=True)
def box2(x,y,a,b,r):
    x=abs(x)-a+r;y=abs(y)-b+r;u=max(x,0.);v=max(y,0.)
    return math.sqrt(u*u+v*v)+min(max(x,y),0.)-r
@njit(fastmath=True)
def smin(a,b,k):
    h=max(k-abs(a-b),0.)/k
    return min(a,b)-h*h*k*.25
@njit(fastmath=True)
def cap(x,y,z,ax,ay,az,bx,by,bz,r0,r1):
    vx=bx-ax;vy=by-ay;vz=bz-az;px=x-ax;py=y-ay;pz=z-az
    t=(px*vx+py*vy+pz*vz)/(vx*vx+vy*vy+vz*vz);t=min(1.,max(0.,t))
    return math.sqrt((px-t*vx)**2+(py-t*vy)**2+(pz-t*vz)**2)-(r0+(r1-r0)*t)
@njit(fastmath=True)
def beam(x,y,z,L):   # I section, flange 44, height 27, along z
    f=box2(x,abs(y)-10.9,22.,2.6,.7); w=box2(x,y,3.2,12.,.1)
    d=smin(f,w,4.5); q=abs(z)-L*.5
    return min(max(d,q),0.)+math.sqrt(max(d,0.)**2+max(q,0.)**2)-.25
# ids: 1 parcel 2 beam 3 bin back with scrap 4 bin front 5 coin 6 hand 7 page on its wedge 8 folder 9 plank
@njit(fastmath=True)
def sdf(s,x,y,z,P,A):
    m=0; d=1e9
    if s==1:
        c=math.cos(P[0]);n=math.sin(P[0]);u=x*c+z*n;w=-x*n+z*c
        v=y-P[2]*.5
        bul=.9*max(0.,1-(u/58)**2)*max(0.,1-(v/24)**2)
        d=box(u,v,w,P[1]*.5,P[2]*.5-.3,P[3]*.5,1.7)-bul*.8
        return d,1
    if s==2:
        c=math.cos(P[0]);n=math.sin(P[0]);u=x*c+z*n;w=-x*n+z*c
        return beam(u,y-13.5,w,P[1]),2
    if s==3 or s==4:
        c=math.cos(P[0]);n=math.sin(P[0]);u=x*c+z*n;w=-x*n+z*c
        W,D,H,f=P[1]*.5,P[2]*.5,P[3],P[4]
        if s==4:
            d=box(u,y-f*.5-1,w-D+2,W,f*.5-1,2.2,1.2)
            d=min(d,box(u,y-f,w-D+2,W+1.5,1.9,3.2,1.6))
            for q in (-1.,1.): d=min(d,box(u-q*(W-16),y-f*.5,w-D-.6,2.2,f*.5-2,1.0,.6))
            return d,4
        d=box(u,y-H*.5,w+D-1.5,W,H*.5,1.6,.8)
        d=min(d,box(u-W+1.5,y-H*.5,w,1.6,H*.5,D,.8)); d=min(d,box(u+W-1.5,y-H*.5,w,1.6,H*.5,D,.8))
        d=min(d,box(u,y-f*.5-1,w,W-1,f*.5-2,D-4,.8))
        rim=min(box(u-W+1.5,y-H,w,3.,2.4,D+1,2.),box(u+W-1.5,y-H,w,3.,2.4,D+1,2.),box(u,y-H,w+D-1.5,W+1,2.4,3.,2.))
        rim=min(rim,box(u-W+1.5,y-H*.5,w-D+1,2.6,H*.5,2.6,1.8),box(u+W-1.5,y-H*.5,w-D+1,2.6,H*.5,2.6,1.8))
        m=4
        d=min(d,rim)
        for i in range(A.shape[0]):
            dx=u-A[i,0];dy=y-A[i,1];dz=w-A[i,2]
            if dx*dx+dy*dy+dz*dz>(d+55)**2: continue
            c1=A[i,5];s1=A[i,6];a=dx*c1+dz*s1;b=-dx*s1+dz*c1
            c2=A[i,7];s2=A[i,8];e=a*c2+dy*s2;g=-a*s2+dy*c2
            t=beam(e,g,b,A[i,4])
            if t<d: d=t;m=100+i
        return d,m
    if s==5:
        r=math.sqrt(x*x+z*z);d=box2(r,y-P[1]*.5,P[0],P[1]*.5-.15,1.5)
        return d,5
    if s==6:
        x=x*P[0]; R=59.; op=P[1]
        # back of the hand, flat against the front left of the tower
        kx,kz=-33.,55.; wx,wz=-86.,36.
        vx=wx-kx;vz=wz-kz;L=math.sqrt(vx*vx+vz*vz);vx/=L;vz/=L
        t=(x-kx)*vx+(z-kz)*vz; nn=(x-kx)*(-vz)+(z-kz)*vx; nn=-nn
        k=min(1.,max(0.,t/L)); hh=21.5-8.5*k*k
        d=box(t-L*.5,y+1.*k,nn-1.5-2.5*math.sin(k*3.14),L*.5+5,hh,7.2,6.8)
        for i in range(4):
            y0=15.8-10.5*i; rr=5.9-(.5 if i==3 else 0.)
            if op<.5:
                a0=math.atan2(kx,kz); a1=(.34,.46,.42,.22)[i]
                a=math.atan2(x,z); q=min(a1,max(a0,a)); Rf=R+5.6
                e=math.sqrt((x-Rf*math.sin(q))**2+(y-y0+1.3*(q-a0))**2+(z-Rf*math.cos(q))**2)
                u=(q-a0)/(a1-a0); rad=rr*(1-.13*u)+.55*math.exp(-((u-.42)/.07)**2)+.35*math.exp(-((u-.74)/.05)**2)
                e-=rad
            else:
                an=(.34,.12,-.08,-.30)[i]; ln=(40.,46.,43.,35.)[i]
                e=min(cap(x,y,z,kx,y0,kz+3,kx+ln*.5,y0+ln*.5*an,kz+10,rr+.3,rr),cap(x,y,z,kx+ln*.5,y0+ln*.5*an,kz+10,kx+ln*.93,y0+ln*an,kz+7,rr,rr*.86))
            d=smin(d,e,3.2)
        # knuckles
            kn=math.sqrt((x-kx-1)**2+(y-y0)**2+(z-kz-4.5)**2)-5.2
            d=smin(d,kn,4.)
        m=6
        # cuff and sleeve
        t2=-(x+74.); fo=1.1*math.sin(t2*.17+y*.09)+.8*math.sin(t2*.31-y*.15+1)
        cu=box(x+83,y+.6,z-33,7.5,20.5,16.,8.)
        g=.05*max(0.,t2-14); sl=box(x+198,y+.6,z-30,110.,18.5+g,15+g*.6,12.)-fo*(.9 if t2>16 else 0)
        ds=min(cu,sl*.8)
        if ds<d: d=ds;m=61 if cu<sl*.8 else 62
        return d*.92,m
    if s==7:
        W,H,D=P[0]*.5,P[1],P[2]   # wedge: height H, run D, slope faces the viewer
        sl=math.sqrt(H*H+D*D); ny=D/sl;nz=H/sl
        # plane through the foot (y=0,z=D/2)
        pn=y*ny+(z-D*.5)*nz
        v=y*nz-(z-D*.5)*ny             # up the slope from the foot, 0..sl
        wd=max(abs(x)-W,pn,-z-D*.5,-y,y-H+1.2)*.96
        led=box(x,y-H*.5,z+D*.5+12,W,H*.5,12.5,1.5)
        d=min(wd,led)-.6; m=9
        foot=box(x,y-3.5,z-D*.5-3.,W,3.6,2.6,1.2); d=min(d,foot)
        # page, a little proud, its lower right corner lifting
        cr=max(0.,(x-W+44)/34+(30-v)/30-.35); lift=1.5+cr*cr*7.5+.5*math.sin(x*.03+1)*max(0.,1-v/60)
        pg=box(x,v-sl*.5-1.5,pn-lift,W-4.5,sl*.5-4.,.45,.3)*.72
        if pg<d: d=pg;m=7
        return d,m
    if s==8:
        c=math.cos(P[0]);n=math.sin(P[0]);u=x*c+z*n;w=-x*n+z*c
        W,H=P[1]*.5,P[2]; lean=.035; yy=y; w=w+lean*yy
        # front cover bows a little over its papers
        b=2.2*math.sin(min(1.,max(0.,yy/H))*3.14)*(1-(u/W)**2*.5)
        f=max(box2(u,yy-H*.47,W,H*.47,5.),abs(w-6.5-b)-.75); d=f*.85;m=8
        top=H+ (0. if u>-.02*W else 15.)
        # back with its tab
        tt=min(1.,max(0.,(u+W*.02)/16.+.5)); hb=H*.985+15*(1-tt*tt*(3-2*tt))
        bk=max(box2(u-1.5,yy-hb*.5,W,hb*.5,4.),abs(w+6)-.75)*.8
        if bk<d: d=bk;m=81
        for i in range(4):
            q=max(box2(u-(1.4,1.9,2.2,2.)[i],yy-(H*.965+(1.5,3.,-.5,-2.5)[i])*.5,W-5,(H*.965+(1.5,3.,-.5,-2.5)[i])*.5,1.),abs(w-(-3.6+i*2.5))-1.12)*.9
            if q<d: d=q;m=82
        lb=box(u,yy-H*.60,w-8.-b,P[3],P[4],.5,.3)
        if lb<d: d=lb;m=83
        # red string round two paper buttons
        sy=H*.24
        for q in (-1.,1.):
            r=math.sqrt((u-q*15)**2+(yy-sy)**2); bt=max(r-7.5,abs(w-9.-b)-1.)
            if bt<d: d=bt;m=84
            r2=math.sqrt((r-4.4)**2+(w-10.6-b)**2)-1.35
            if r2<d: d=r2;m=85
        st=cap(u,yy,w,-W-1,sy-1,7.3,-15,sy-3.6,10.8+2,1.25,1.25)
        st=min(st,cap(u,yy,w,15,sy+3.6,12.8,W+1,sy+1,7.3,1.25,1.25),cap(u,yy,w,-15,sy+4.2,12.8,15,sy-4.2,12.8,1.25,1.25))
        st=min(st,cap(u,yy,w,-15,sy-4.2,12.8,15,sy+4.2,13.6,1.25,1.25),cap(u,yy,w,15,sy-4,12.8,24,sy-34,11.,1.25,1.1),cap(u,yy,w,24,sy-34,11.,21,sy-41,11.,1.9,2.4))
        if st<d: d=st;m=85
        return d,m
    if s==9:
        return box(x,y+P[1]*.5,z,P[0]*.5,P[1]*.5,P[2]*.5,1.8),9
    return d,m
@njit(fastmath=True)
def tx(T,o,w,h,u,v,ch):   # texture kept in one flat array
    a=min(h-1,max(0,int(v*h)));b=min(w-1,max(0,int(u*w)))
    return T[o+(a*w+b)*3+ch]
@njit(fastmath=True)
def wood(x,y,z,sd):
    g=fbm(x*.012+sd,y*.16,z*.16)*3.2; r=.5+.5*math.sin((y*.35+z*.5+g*6.)+sd); f=ns(x*.05,y*1.9,z*1.9+sd)
    k=.62+.3*r+.16*f
    return .50*k,.265*k,.115*k
@njit(fastmath=True)
def mat(s,m,x,y,z,nx,ny,nz,P,A,T,O):
    # colour, how metallic, how rough, how shiny, bump
    r=g=b=.6;me=0.;ro=.8;sp=.04;bx=by=bz=0.
    if m==1:
        c=math.cos(P[0]);n=math.sin(P[0]);u=x*c+z*n;w=-x*n+z*c;v=y-P[2]*.5
        nu=nx*c+nz*n;nw=-nx*n+nz*c;sd=P[4]
        k=1+.07*fbm(u*.05+sd,v*.05,w*.05)+.06*ns(u*.25+sd,v*2.2,w*.25)+.05*ns(u*1.3,v*1.3+sd,w*1.3)
        r,g,b=.56*k,.285*k,.112*k
        ed=min(P[1]*.5-abs(u),9.) if abs(nu)<.5 else 9.; e2=P[2]*.5-abs(v) if abs(ny)<.5 else 9.; e3=P[3]*.5-abs(w) if abs(nw)<.5 else 9.
        e=min(ed,e2,e3); wr=max(0.,1-e/2.6)*(.6+.5*ns(u*.3+sd,v*.3,w*.3)); r+=.16*wr;g+=.12*wr;b+=.085*wr
        # faint flutes of the board under the skin
        by=.035*math.sin(v*2.1) if abs(ny)<.5 else 0.; bx=.02*ns(u*.8,v*.8,w*.8+sd)
        tp=P[5]
        if abs(u-tp)<11.5 and abs(nu)<.6:
            ed=11.5-abs(u-tp); t=ns(u*.5,v*.16+w*.16,sd)*.08+ns(u*2.5,v*.3,w*.3)*.05
            if P[6]>.5: r,g,b=1.0*(1+t),.335*(1+t),.008*(1+t)
            else: r,g,b=.74*(1+t),.64*(1+t),.47*(1+t)
            if ed<.9: r*=.72;g*=.7;b*=.68
            ro=.45;sp=.05;bx=.09*ns(u*.22+sd,v*.12,w*.12);by=.09*ns(u*.2,v*.13+4,w*.13)
        if nw>.6:
            su=(u-P[7])/26+.5;sv=.5-(v-P[8])/24
            co=P[9];a=su-.5;q=sv-.5;su=a*26*math.cos(co)-q*24*math.sin(co);sv=a*26*math.sin(co)+q*24*math.cos(co);su=su/26+.5;sv=sv/24+.5
            if 0<su<1 and 0<sv<1:
                r=tx(T,O[0],O[1],O[2],su,sv,0);g=tx(T,O[0],O[1],O[2],su,sv,1);b=tx(T,O[0],O[1],O[2],su,sv,2);ro=.7;by=0.
            elif -.03<su<1.07 and -.02<sv<1.1: r*=.55;g*=.55;b*=.55
    elif m==2 or m>=100:
        rust=0.;sd=P[2]
        if m>=100:
            i=m-100;c=math.cos(P[0]);n=math.sin(P[0]);u=x*c+z*n;w=-x*n+z*c;dx=u-A[i,0];dy=y-A[i,1];dz=w-A[i,2]
            a=dx*A[i,5]+dz*A[i,6];zz=-dx*A[i,6]+dz*A[i,5];e=a*A[i,7]+dy*A[i,8];yy=-a*A[i,8]+dy*A[i,7];L=A[i,4];sd=A[i,9];rust=A[i,10]
            nu=nx*c+nz*n;nw=-nx*n+nz*c;fn=-nu*A[i,6]+nw*A[i,5];xx=e
        else:
            c=math.cos(P[0]);n=math.sin(P[0]);xx=x*c+z*n;zz=-x*n+z*c;yy=y-13.5;L=P[1];fn=-nx*n+nz*c
        me=1.
        if fn>.7:      # sawn end, bright, with the marks of the blade
            k=(1+.05*ns(xx*.12+sd,yy*1.6+xx*.5,sd)+.03*ns(xx*.5,yy*3.5,sd))*(.45 if m>=100 else 1.)
            r,g,b=.80*k,.85*k,.91*k;ro=.42;by=.03*math.sin(yy*3.1+xx*1.0+ns(xx*.2,yy*.2,sd)*2)
        else:
            k=1+.14*ns(xx*.3+sd,yy*.3,zz*.06)+.08*ns(xx*1.5,yy*1.5,zz*.2+sd)
            r,g,b=.42*k,.475*k,.55*k;ro=.34;bx=.05*ns(xx*.8,yy*.8,zz*.1);by=.05*ns(xx*.7+4,yy*.8,zz*.1)
        q=fbm(xx*.09+sd*3,yy*.09,zz*.09)*.9+.35*ns(xx*.5,yy*.5+sd,zz*.5)+rust*1.9-1.0
        if q>0:
            q=min(1.,q*2.6);k=.75+.4*ns(xx*.7,yy*.7,zz*.7+sd)+.2*ns(xx*2,yy*2,zz*2)
            r=r*(1-q)+.40*k*q;g=g*(1-q)+.145*k*q;b=b*(1-q)+.052*k*q;me=1-q;ro=ro*(1-q)+.85*q;sp=.03;bx+=.16*q*ns(xx*1.6,yy*1.6,zz*1.6);by+=.16*q*ns(xx*1.6+9,yy*1.6,zz*1.6)
    elif m==4:
        c=math.cos(P[0]);n=math.sin(P[0]);u=x*c+z*n;w=-x*n+z*c
        k=1+.10*fbm(u*.06,y*.03,w*.06)+.04*ns(u*.6,y*.6,w*.6)
        r,g,b=.030*k,.175*k,.128*k;ro=.32;sp=.05;bx=.035*ns(u*.35,y*.35,w*.35);by=.035*ns(u*.3+5,y*.35,w*.35)
        q=fbm(u*.11+3,y*.11,w*.11)+.5*ns(u*.6,y*.6,w*.6)
        f=P[4]
        edge=(y<7 or abs(y-f)<3 or abs(y-P[3])<4 or abs(abs(u)-P[1]*.5)<3.5)
        if q>(.42 if edge else .80): r,g,b=.33,.17,.10;ro=.8
        if s==4 and nz>.5:
            a=tx(T,O[0],O[1],O[2],u/138+.5,1-(y-1)/34,0)
            if a>.4 and ns(u*.5,y*.5,7.)<.80: r,g,b=.86,.84,.76;ro=.6
    elif m==5:
        me=1.;rr=math.sqrt(x*x+z*z)
        k=1+.06*fbm(x*.06+P[2],y*.2,z*.06)
        r,g,b=1.08*k,.455*k,.045*k;ro=.30
        if ny<.6:
            a=math.atan2(x,z);q=math.sin(a*96+P[2]);bx=q*.32*math.cos(a);bz=-q*.32*math.sin(a)
            gr=max(0.,-math.cos(a*96+P[2]));r*=1-.28*gr;g*=1-.34*gr;b*=1-.42*gr
            if y<1.6 or y>P[1]-1.3: bx*=.1;bz*=.1
        else:
            if rr<49 and P[3]>.5: r*=.92;g*=.88;b*=.78;ro=.36
            elif rr<49:
                # struck face: sunk field, raised mark
                a=tx(T,O[0],O[1],O[2],x/116+.5,z/116+.5,0);e=.006
                gx=tx(T,O[0],O[1],O[2],x/116+.5+e,z/116+.5,0)-tx(T,O[0],O[1],O[2],x/116+.5-e,z/116+.5,0)
                gz=tx(T,O[0],O[1],O[2],x/116+.5,z/116+.5+e,0)-tx(T,O[0],O[1],O[2],x/116+.5,z/116+.5-e,0)
                bx=-gx*.55;bz=-gz*.55;r*=.92;g*=.88;b*=.78;ro=.36
                if a>.5: r,g,b=.085,.038,.01;ro=.5
            elif rr<51: bx=-x/rr*.5;bz=-z/rr*.5;r*=.6;g*=.55;b*=.5
    elif m==6:
        k=1+.05*fbm(x*.07,y*.07,z*.07)+.035*ns(x*.9,y*.9,z*.9)
        r,g,b=P[2]*k,P[3]*k,P[4]*k;ro=.5;sp=.035
        bx=.04*ns(x*.7,y*.7,z*.7);by=.04*ns(x*.7,y*.7+5,z*.7)
        X=x*P[0]
        if P[1]<.5:
            a=math.atan2(X,z)
            for i in range(4):
                a1=(.34,.46,.42,.22)[i];y0=15.8-10.5*i-1.3*(a1+.54)
                du=(a-a1+.035)*64/4.6;dv=(y-y0)/3.2;q=du*du*du*du+dv*dv*dv*dv
                if q<1 and z>20: r=min(.95,r*1.25+.16);g=min(.9,g*1.25+.12);b=min(.9,b*1.25+.11);ro=.22;sp=.06
                elif q<1.9 and z>20: r*=.72;g*=.66;b*=.64
    elif m==61 or m==62:
        k=1+.05*fbm(x*.05,y*.05,z*.05); wv=math.sin(x*2.6)*math.sin(y*2.6)
        r,g,b=P[5]*k,P[6]*k,P[7]*k;ro=.9;sp=.0;bx=.12*math.cos(x*2.6);by=.12*math.cos(y*2.6)
        X=x*P[0]
        if m==61 and (abs(X+78.)<.6 or abs(X+88.)<.6) and math.sin(y*1.5)>-.3: r*=.55;g*=.55;b*=.6
        if m==62 and P[8]>.5 and abs(math.sin(y*.42))>.93: r=r*.5+.1*.5;g=g*.5+.13*.5;b=b*.5+.42*.5
        r*=1+.06*wv;g*=1+.06*wv;b*=1+.06*wv
    elif m==7:
        W,H,D=P[0]*.5,P[1],P[2];sl=math.sqrt(H*H+D*D);v=y*(H/sl)-(z-D*.5)*(D/sl)
        u=x/(2*W-9)+.5;q=1-(v-5.5)/(sl-8.)
        r=tx(T,O[0],O[1],O[2],u,q,0);g=tx(T,O[0],O[1],O[2],u,q,1);b=tx(T,O[0],O[1],O[2],u,q,2)
        k=1+.02*ns(x*.7,v*.7,3.);r*=k;g*=k;b*=k;bx=.012*ns(x*.5,v*.5,1.);ro=.7
    elif m==8 or m==81 or m==84:
        k=1+.06*fbm(x*.03+m,y*.03,z*.03)+.035*ns(x*.6,y*2.5,1.)+.03*ns(x*2.,y*2.,2.)
        r,g,b=.76*k,.455*k,.175*k
        if m==81: r*=.86;g*=.84;b*=.8
        if m==84: r,g,b=.50*k,.035*k,.10*k
        h=abs(y-P[2]*.045)
        if m==8 and h<.7: r*=.72;g*=.7;b*=.68
        bx=.02*ns(x*.5,y*1.5,0.);by=.02*ns(x*.5,y*1.5,5.);ro=.62
    elif m==82: r,g,b=.90,.885,.83
    elif m==83:
        c=math.cos(P[0]);n=math.sin(P[0]);u=(x*c+z*n)/(2*P[3])+.5;v=.5-(y-P[2]*.60)/(2*P[4])
        r=tx(T,O[3],O[4],O[5],u,v,0);g=tx(T,O[3],O[4],O[5],u,v,1);b=tx(T,O[3],O[4],O[5],u,v,2);ro=.7
    elif m==85:
        q=.5+.5*math.sin((x+y*1.3)*2.1);r,g,b=.62*(.6+.5*q),.022,.095*(.6+.5*q);ro=.8
    elif m==9:
        r,g,b=wood(x,y,z,P[3] if s==9 else 2.3);ro=.42;sp=.045;bx=.03*ns(x*.05,y*2.,z*2.);by=.05*ns(x*.05,y*2.+3,z*2.)
    return r,g,b,me,ro,sp,bx,by,bz
LX,LY,LZ=-.56,.70,.62
_l=math.sqrt(LX*LX+LY*LY+LZ*LZ);LX/=_l;LY/=_l;LZ/=_l
@njit(fastmath=True)
def env(dx,dy,dz,y,spec,ground):
    if dy<0 and ground:             # the plank
        t=y/max(-dy,1e-3);k=min(1.,t/26.)*.9+.06
        if spec: return .42*k,.40*k,.40*k
        return .34*k,.20*k,.10*k
    r=g=b=.0
    u=.5+.5*dy
    r=.20+.34*u;g=.21+.34*u;b=.26+.35*u
    if dz<-.1: 
        k=min(1.,(-dz-.1)*3);r=r*(1-k)+.085*k;g=g*(1-k)+.10*k;b=b*(1-k)+.33*k
    if dx>.2 and dz>-.1: r*=.72;g*=.74;b*=.84
    if spec:
        q=dx*LX+dy*LY+dz*LZ
        if q>.86: k=min(1.,(q-.86)/.035);r+=4.6*k;g+=4.3*k;b+=3.7*k
        if dz<-.1:
            k=min(1.,(-dz-.1)*3)*(.75+.45*dx*-1.2);r=r*(1-k)+.98*k;g=g*(1-k)+.93*k;b=b*(1-k)+.88*k
        if abs(dx-.62)<.10 and dy>-.35 and dz>0: r+=.95;g+=1.0;b+=1.15
        if abs(dx+.15)<.06 and abs(dy)<.5 and dz>0: r*=.5;g*=.5;b*=.5
        if dx>.75 and dz>0: r*=.45;g*=.45;b*=.5
    return r,g,b
@njit(fastmath=True)
def march(s,x,y,z,dx,dy,dz,P,A,far,n):
    t=0.
    for i in range(n):
        d,m=sdf(s,x+dx*t,y+dy*t,z+dz*t,P,A)
        if d<.018+.00002*t: return t,m
        t+=d
        if t>far: break
    return -1.,0
@njit(fastmath=True)
def normal(s,x,y,z,P,A):
    e=.05
    a,_=sdf(s,x+e,y-e,z-e,P,A);b,_=sdf(s,x-e,y-e,z+e,P,A);c,_=sdf(s,x-e,y+e,z-e,P,A);d,_=sdf(s,x+e,y+e,z+e,P,A)
    nx=a-b-c+d;ny=-a-b+c+d;nz=-a+b-c+d;l=math.sqrt(nx*nx+ny*ny+nz*nz)+1e-9
    return nx/l,ny/l,nz/l
@njit(parallel=True,fastmath=True)
def render(s,W,H,ox,oy,P,A,T,O,spp,ground,S,CE,SE):
    out=np.zeros((H,W,4),np.float32);q0=int(math.sqrt(spp))
    for i in prange(H):
        for j in range(W):
            ar=ag=ab=aa=0.
            for k in range(q0*q0):
                sx=(j+(k%q0+np.random.random())/q0)/S-ox; sy=oy-(i+(k//q0+np.random.random())/q0)/S
                dx,dy,dz=0.,-SE,-CE
                x=sx;y=sy*CE-dy*(-400);z=-sy*SE+400*CE
                y=sy*CE+400*SE
                t,m=march(s,x,y,z,dx,dy,dz,P,A,900.,190)
                if t<0: continue
                aa+=1.;cr=cg=cb=0.;wr=wg=wb=1.
                for bounce in range(3):
                    x+=dx*t;y+=dy*t;z+=dz*t
                    nx,ny,nz=normal(s,x,y,z,P,A)
                    r,g,b,me,ro,sp,bx,by,bz=mat(s,m,x,y,z,nx,ny,nz,P,A,T,O)
                    if m<0: break
                    gx,gy,gz=nx,ny,nz
                    nx+=bx;ny+=by;nz+=bz;l=math.sqrt(nx*nx+ny*ny+nz*nz);nx/=l;ny/=l;nz/=l
                    X=x+gx*.12;Y=y+gy*.12;Z=z+gz*.12
                    u=np.random.random();v=np.random.random()*6.28318
                    vis=-1.
                    # the lamp, a wide one
                    lx=LX+(np.random.random()-.5)*.26;ly=LY+(np.random.random()-.5)*.26;lz=LZ+(np.random.random()-.5)*.26
                    nl=nx*lx+ny*ly+nz*lz;gl=gx*lx+gy*ly+gz*lz
                    if m==6: nl=(nl+.18)/1.18
                    if nl>0 and (gl>0 or m==6) and me<.999 or (me>0 and nl>0):
                        tt,_=march(s,X,Y,Z,lx,ly,lz,P,A,420.,70);vis=1. if tt<0 else 0.
                        if vis>0:
                            kd=(1-me)*nl
                            cr+=wr*r*kd*2.05;cg+=wg*g*kd*1.92;cb+=wb*b*kd*1.66
                            hx=lx-dx;hy=ly-dy;hz=lz-dz;hl=math.sqrt(hx*hx+hy*hy+hz*hz);nh=max(0.,(nx*hx+ny*hy+nz*hz)/hl)
                            a=ro*ro;dn=nh*nh*(a*a-1)+1;D=a*a/(3.1416*dn*dn)*nl*.55
                            D=min(D,9.)
                            fr=r if me>.5 else sp;fg=g if me>.5 else sp;fb=b if me>.5 else sp
                            cr+=wr*fr*D*2.;cg+=wg*fg*D*1.88;cb+=wb*fb*D*1.62
                    if bounce==2: break
                    # onward: a mirror for metal, anywhere for the rest
                    c0=math.sqrt(1-u);s0=math.sqrt(u)
                    if np.random.random()<me:
                        dn=dx*nx+dy*ny+dz*nz;dx-=2*dn*nx;dy-=2*dn*ny;dz-=2*dn*nz
                        q=ro*ro*.9;dx+=q*(np.random.random()-.5)*2;dy+=q*(np.random.random()-.5)*2;dz+=q*(np.random.random()-.5)*2
                        l=math.sqrt(dx*dx+dy*dy+dz*dz);dx/=l;dy/=l;dz/=l
                        if dx*gx+dy*gy+dz*gz<0: dn=dx*gx+dy*gy+dz*gz;dx-=2*dn*gx;dy-=2*dn*gy;dz-=2*dn*gz
                        mir=True
                    else:
                        if abs(nx)<.8: tx_,ty_,tz_=0.,nz,-ny
                        else: tx_,ty_,tz_=-nz,0.,nx
                        l=math.sqrt(tx_*tx_+ty_*ty_+tz_*tz_);tx_/=l;ty_/=l;tz_/=l
                        ux=ny*tz_-nz*ty_;uy=nz*tx_-nx*tz_;uz=nx*ty_-ny*tx_
                        a=s0*math.cos(v);e=s0*math.sin(v)
                        dx=tx_*a+ux*e+nx*c0;dy=ty_*a+uy*e+ny*c0;dz=tz_*a+uz*e+nz*c0;mir=False
                    wr*=r;wg*=g;wb*=b
                    x,y,z=X,Y,Z
                    t,m=march(s,x,y,z,dx,dy,dz,P,A,420.,80)
                    if t<0:
                        er,eg,eb=env(dx,dy,dz,max(y,0.5),mir,ground);cr+=wr*er;cg+=wg*eg;cb+=wb*eb
                        break
                ar+=min(cr,6.);ag+=min(cg,6.);ab+=min(cb,6.)
            n=q0*q0
            if aa>0: out[i,j,0]=ar/aa;out[i,j,1]=ag/aa;out[i,j,2]=ab/aa
            out[i,j,3]=aa/n
    return out
def tex(n):
    im=np.asarray(Image.open(f'tex/{n}.png').convert('RGB')).astype(np.float32)/255
    return (im**2.2).reshape(-1),im.shape[1],im.shape[0]
os.makedirs('spr',exist_ok=True)
def go(name,s,P,ext,spp=64,texs=(),A=None,ground=True,expo=1.0):
    t0=time.time();l,tp,r,bt=ext;W=int((l+r)*S);H=int((tp+bt)*S)
    flat=[];O=[];o=0
    for n in texs:
        a,w,h=tex(n);flat.append(a);O+=[o,w,h];o+=len(a)
    T=np.concatenate(flat).astype(np.float32) if flat else np.zeros(3,np.float32)
    O=np.array((O+[0]*6)[:6],np.int64)
    A=np.zeros((1,11)) if A is None else A
    o=render(s,W,H,float(l),float(tp),np.array(P,float),A,T,O,spp,ground,S,CE,SE)
    c=o[...,:3]*expo*.60;c=np.clip((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0,1)**(1/2.2)
    im=Image.fromarray((np.dstack([c,o[...,3]]).clip(0,1)*255+.5).astype(np.uint8));im.save(f'spr/{name}.png')
    mp='spr/meta.json';me=json.load(open(mp)) if os.path.exists(mp) else {}
    me[name]=dict(x=l,y=tp,w=W/S,h=H/S);json.dump(me,open(mp,'w'));print(name,W,H,round(time.time()-t0,1),flush=True)
R=math.radians
def parcel(i,spp=64):
    yaw=[16,21,13,19,15,22,17][i];tp=[-12,-8,-14,-10,-13,-9,-12][i]
    go(f'parcel{i}',1,[R(yaw),116,49,78,i*3.7,tp,1 if i>4 else 0,34+(-1)**i*1.5,[3,1,4,2,0,3,2][i],R([2,-3,1,4,-2,3,-4][i])],(76,72,82,14),spp,['slip'])
def beams(i,spp=64): go(f'beam{i}',2,[R([24,22,26][i]),[46,44,47][i],i*5.1+1],(34,42,38,12),spp,expo=1.25)
BIN=dict(yaw=R(12),W=142,D=64,H=312,f=34)
def scraps(): return heap(18)[:13]      # the seven on top of them are drawn by the page, in the same places (spots.py)
def bins(k,spp=36):
    b=BIN
    go('bin'+k,3 if k=='back' else 4,[b['yaw'],b['W'],b['D'],b['H'],b['f']],(84,320,92,16),spp,['none'],scraps() if k=='back' else None)
def binp(spp=100): b=BIN;go('binfrontp',4,[b['yaw'],b['W'],b['D'],b['H'],b['f']],(84,320,92,16),spp,['wastep'])
def coins(i,spp=81): go(f'coin{i}' if i<3 else 'coinb',5,[58,11.3,i*1.3,1 if i>2 else 0],(60,28,60,17),spp,['coin'],expo=2.1)
HANDS=[(-1,(.60,.335,.205),(.86,.82,.72),1),(-1,(.285,.13,.072),(.16,.36,.62),0),(1,(.43,.215,.12),(.58,.015,.085),0),(1,(.20,.088,.05),(.95,.36,.015),0)]
def hands(i,p,spp=64):
    sd,sk,sl,st=HANDS[i];l,r=(232,36) if sd<0 else (36,232)
    go(f'hand{i}{"co"[p]}',6,[1 if sd<0 else -1,p,*sk,*sl,st],(l,28,r,48),spp,ground=False)
def page(spp=64): go('page',7,[222,86,64],(116,104,116,14),spp,['pageb'])
def folder(spp=64):
    go('folder',8,[R(9),184,236,64,20],(108,258,112,10),spp,['labelb','labelb']);go('folderp',8,[R(9),190,236,75,46],(112,258,116,10),spp,['labelpb','labelpb'])
def folderp(spp=64): go('folderp',8,[R(9),190,236,75,46],(112,258,116,10),spp,['labelpb','labelpb'])
def plank(spp=64): go('plank',9,[264,13,68,1.7],(134,12,134,26),spp,ground=False)
if __name__=='__main__':
    for a in sys.argv[1:]:
        n,_,q=a.partition(':');sp=int(q or 64)
        if n=='parcels': [parcel(i,sp) for i in range(7)]
        elif n=='beams': [beams(i,sp) for i in range(3)]
        elif n=='bin': bins('back',sp);bins('front',sp)
        elif n=='coins': [coins(i,sp) for i in range(4)]
        elif n=='hands': [hands(i,p,sp) for i in range(4) for p in (0,1)]
        elif n=='test': parcel(5,sp);beams(0,sp);coins(0,sp);hands(0,0,sp);hands(3,1,sp);page(sp);folder(sp);plank(sp);bins('back',sp);bins('front',sp)
        else: globals()[n](sp)
