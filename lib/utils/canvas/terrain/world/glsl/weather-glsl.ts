// Premultiplied sandstorm (wind-aligned veils drifting in gusts, streaks and fine grains over sand) and blizzard (small noise-driven flakes and haze over snow); several cell scales with hashed phase, speed and life; needs h(), vn(), fbm(), uStyle, uFxPx, uTime and the WEATHER_* defines.
export const GLSL_WEATHER = `
vec4 weather(vec2 px,float t,float sand,float snow){
 t*=.65;
 vec4 acc=vec4(0);
 vec2 pf=px/uFxPx;
 if(sand>.03){
  vec2 wd=normalize(vec2(1.,WEATHER_SAND_WIND)),wn=vec2(-wd.y,wd.x);
  vec2 q=vec2(dot(pf,wd),dot(pf,wn));
  float sh=t*WEATHER_SAND_SPEED+WEATHER_SAND_SPEED*.7*sin(t*.4)+WEATHER_SAND_SPEED*.3*sin(t*1.1+1.7);
  float gust=smoothstep(.25,.75,vn(vec2((q.x-sh)/500.,t*.12+q.y/900.)));
  float v1=.62*vn(vec2((q.x-sh*.8)/320.,q.y/70.))+.38*vn(vec2((q.x-sh*.8)/150.+3.,q.y/32.));
  float v2=.62*vn(vec2((q.x-sh*1.25)/200.+9.,q.y/46.+5.))+.38*vn(vec2((q.x-sh*1.25)/90.+1.,q.y/20.));
  float veil=smoothstep(.3,.7,v1)*.65+smoothstep(.34,.74,v2)*.35;
  float dens=clamp(.3+.7*veil,0.,1.)*(.55+.45*gust)*smoothstep(.1,.6,sand);
  float sk=0.;
  for(int i=0;i<3;i++){
   float fi=float(i);
   vec2 cell=vec2(150.+40.*fi,15.+4.*fi);
   vec2 g=vec2((q.x-sh*(1.+.35*fi))/cell.x+fi*.37,q.y/cell.y+fi*.61);
   vec2 c=floor(g);
   float life=1.5+h(c+2.2)*3.;
   float tl=t/life+h(c)*life;
   float on=step(h(c+7.3+floor(tl)*.31),.85*dens);
   float fade=sin(3.1416*fract(tl));
   vec2 pos=vec2(.32+.36*h(c+1.1),.3+.4*h(c+4.7));
   vec2 d=(g-c-pos)*cell;
   float sl=WEATHER_STREAK_L*.12*(.6+.8*h(c+9.));
   sk+=on*fade*exp(-d.x*d.x/(2.*sl*sl)-d.y*d.y/(2.*.9*.9*(1.+fi*.5)));
  }
  vec2 gp=vec2(q.x-sh*1.7,q.y)/4.5;
  vec2 gc=floor(gp);
  vec2 gpos=vec2(h(gc+1.7),h(gc+8.2));
  float grain=step(h(gc+3.3+floor(t*1.5+h(gc)*5.)*.17),.4*veil*gust+.04*dens)*(1.-smoothstep(.25,.9,length((gp-gc-gpos)*4.5)));
  float ah=clamp(veil*dens*.6,0.,.45);
  float sa=clamp(sk*1.1,0.,.9);
  float ag=clamp(grain*.7*sand,0.,.7);
  vec3 cv=WEATHER_SAND*.6,cl=min(WEATHER_SAND*1.1+.06,1.);
  if(uStyle>.5){cv=WEATHER_INK_SAND;cl=WEATHER_INK_SAND;ah*=WEATHER_INK_ALPHA;sa*=WEATHER_INK_ALPHA;ag*=WEATHER_INK_ALPHA;}
  float al=clamp(sa+ag*(1.-sa),0.,.85);
  acc=vec4(cl*al,al)+vec4(cv*ah,ah)*(1.-al);
 }
 if(snow>.03){
  vec3 col=WEATHER_SNOW;float wa=0.;
  for(int i=0;i<3;i++){
   float fi=float(i);
   float sc=.62+.3*fi;
   vec2 cell=vec2(15.,15.)*sc;
   vec2 q0=(pf+vec2(fi*53.,fi*29.))/cell;
   float rs=.7+.6*h(floor(q0*.5)+fi*3.);
   vec2 turb=vec2(vn(pf/60.+vec2(t*.4,fi*9.)),vn(pf/60.+vec2(fi*5.,t*.35)))-.5;
   vec2 q=q0+(vec2(t*(80.+35.*fi)*rs,-t*(40.+16.*fi)*rs)+turb*70.)/cell;
   vec2 c=floor(q);
   float life=2.+h(c+8.1)*5.;
   float tl=t/life+h(c)*life;
   float on=step(h(c+17.3+floor(tl)*.29),.4*smoothstep(.1,.6,snow));
   float fade=sin(3.1416*fract(tl));
   vec2 pos=vec2(.2+.6*h(c+fi*3.1),.2+.6*h(c+5.9+fi));
   vec2 d=(q-c-pos)*cell;
   vec2 wd=normalize(vec2(-.9,.42)+(vec2(h(c+3.),h(c+6.))-.5)*.5);
   float al=dot(d,wd),pe=dot(d,vec2(-wd.y,wd.x));
   float f=exp(-al*al/(2.*3.*3.)-pe*pe/(2.*1.*1.*sc));
   wa+=on*fade*f;
  }
  float hz=smoothstep(.4,.85,fbm(vec2(pf.x/200.+t*.9,pf.y/110.-t*.3)))*.3;
  float a=clamp((wa*1.+hz)*snow,0.,.85);
  if(uStyle>.5){col=WEATHER_INK_SNOW;a*=WEATHER_INK_ALPHA;}
  acc=acc+vec4(col*a,a)*(1.-acc.a);
 }
 return acc;
}`;
