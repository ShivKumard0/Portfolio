// The hands. y is up, z comes towards us, px of the 1536 window.
const SCENES={}, SPRITES={}, TEX={};
// ── hands round the coins: v = person + 4 if open + 8 for the whole hand, without the coins that hide part of it
SCENES.hand=`
const float RC=58.;
float fing(vec3 p,float y,float e,float op,float r){ float a=atan(p.z,-p.x), R=RC+r-.3+op*(3.+9.*clamp(a-.4,0.,2.)); float ac=clamp(a,.45,e-op*.25); 
  float yy=y*(1.+op*.25*clamp(a-.4,0.,1.5))-.8*ac; vec3 c=vec3(-cos(ac)*R,yy,sin(ac)*R); float u=(ac-.45)/(e-.45); float rr=r*(1.-.20*u)+.55*exp(-pow((u-.42)*9.,2.))+.4*exp(-pow((u-.76)*11.,2.)); return length(p-c)-rr; }
float person(){ return mod(uVar,4.); } bool thru=false; 
vec3 loc(vec3 p){ if(person()>1.5) p.x=-p.x; return p; }
vec2 map(vec3 q){ vec3 p=loc(q); float op=step(3.5,mod(uVar,8.)); 
  float y0=18.,y1=6.,y2=-6.,y3=-17.; float d=fing(p,y0,1.20,op,6.3); d=smin(d,fing(p,y1,1.34,op,6.6),1.6); d=smin(d,fing(p,y2,1.27,op,6.3),1.6); d=smin(d,fing(p,y3,1.06,op,5.5),1.6);
  float m=900.; for(int i=0;i<4;i++){ float y=i==0?y0:i==1?y1:i==2?y2:y3; vec3 k=vec3(-57.,y*(1.+op*.1),29.); vec3 w=vec3(-98.,y*.52,9.); m=smin(m,cap(p,k,w,8.2),6.); m=smin(m,length(p-k-vec3(0,0,1.))-8.3,3.); }
  d=smin(d,m,5.); d=smin(d,cap(p,vec3(-96.,10.,8.),vec3(-70.,29.,-4.),8.),9.); d=smin(d,cap(p,vec3(-70.,29.,-4.),vec3(-44.,27.,-46.),7.),4.);
  vec3 a=p-vec3(-106.,0,6.); float fo=length(vec2(a.y/1.25,a.z))-13.; fo=max(fo,abs(p.x+106.)-26.); d=smin(d,fo,12.);
  float fold=1.1*sin(p.x*.19+2.*sin(p.y*.07)+p.z*.05)*smoothstep(-119.,-135.,p.x)+.8*fbm(p*.08);
  float sl=length(vec2(a.y/1.28,a.z))-(19.5+(-p.x-111.)*.035)-fold; sl=max(sl*.8,abs(p.x+181.)-66.); sl=max(sl,-(length(vec2(a.y/1.28,a.z))-17.));
  float cu=length(vec2(a.y/1.28,a.z))-21.3; cu=max(cu,abs(p.x+119.)-7.5); cu=max(cu,-(length(vec2(a.y/1.28,a.z))-17.6))-.5;
  return un(un(vec2(d*.9,1.),vec2(length(q.xz)-RC+(thru?900.:0.),9.)),un(vec2(sl,2.),vec2(cu*.9,3.))); }
M mat(float id, vec3 p, vec3 n){ if(id==9.) return M(vec3(.75,.42,.08),.8,0.,.5); p=loc(p); float k=person(); 
  if(id>1.5){ vec3 c=k<.5?vec3(.80,.77,.70):k<1.5?vec3(.16,.27,.50):k<2.5?vec3(.52,.025,.115):vec3(.10,.33,.20); float w=.5+.5*sin(p.x*3.2)*sin(atan(p.y,p.z)*70.); c*=.85+.15*w; if(id>2.5) c*=abs(abs(p.x+119.)-5.5)<.5?.72:1.03; return M(c,.95,0.,.12); }
  vec3 s=k<.5?vec3(.58,.315,.19):k<1.5?vec3(.235,.105,.055):k<2.5?vec3(.40,.195,.10):vec3(.145,.062,.036);
  float a=atan(p.z,-p.x); float f=fbm(p*.25); s*=.90+.2*f; s=mix(s,s*vec3(1.12,.82,.74),.5*smoothstep(.3,.7,fbm(p*.06+4.)));
  float R=length(p.xz); float out1=R-RC; float y=p.y+.8*a; float e=abs(y-18.)<6.?1.20:abs(y-6.)<6.?1.34:abs(y+6.)<6.?1.27:1.06; float yc=abs(y-18.)<6.?18.:abs(y-6.)<6.?6.:abs(y+6.)<6.?-6.:-17.;
  float nl=box2(vec2((a-e+.035)*62.,y-yc),vec2(4.2,3.1),2.4); if(mod(uVar,8.)<3.5&&out1>7.5){ if(nl<0.) return M(mix(s,vec3(.80,.52,.42),.55),.3,0.,1.); if(nl<.7) s*=.6; }
  float cr=min(abs(a-.80),abs(a-1.06)); s*=1.-.22*smoothstep(.03,.0,cr)*step(.6,a);
  return M(s,.5,0.,.7); }`;
for(let k=0;k<4;k++) for(const [n,v] of [["hand"+k,k],["hand"+(k+4),k+4],["whole"+k,k+12]]) SPRITES[n]={scene:"hand",l:k<2?248:60,r:k<2?60:248,t:44,b:50,v,pitch:14,floor:[.3,.2,.08]};
