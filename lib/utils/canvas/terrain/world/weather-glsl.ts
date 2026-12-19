// Premultiplied sandstorm (fine dust motes and haze over sand) and blizzard (small noise-driven flakes and haze over snow); several cell scales with hashed phase, speed and life; needs h(), vn(), fbm(), uStyle, uFxPx, uTime and the WEATHER_* defines.
export const GLSL_WEATHER = `
vec4 weather(vec2 px,float t,float sand,float snow){
 t*=.65;
 vec4 acc=vec4(0);
 vec2 pf=px/uFxPx;
 if(sand>.03){
  float sk=0.;
  for(int i=0;i<3;i++){
   float fi=float(i);
   float cs=7.+3.*fi;
   vec2 g0=(pf+vec2(fi*91.,fi*37.))/cs;
   float rs=.7+.6*h(floor(g0*.4)+fi);
   vec2 turb=vec2(vn(pf/45.+vec2(t*.5,fi*7.)),vn(pf/45.+vec2(fi*3.,t*.45)))-.5;
   vec2 g=g0+(vec2(t*(60.+25.*fi)*rs,-t*(9.+4.*fi)*rs)+turb*60.)/cs;
   vec2 c=floor(g);
   float life=2.+h(c+2.2)*6.;
   float tl=t/life+h(c)*life;
   float on=step(h(c+7.3+floor(tl)*.31),.5*smoothstep(.1,.6,sand));
   float fade=sin(3.1416*fract(tl));
   vec2 pos=vec2(.2+.6*h(c+1.1),.2+.6*h(c+4.7));
   float d=length((g-c-pos)*cs);
   float r=.8+.35*fi+.4*h(c+9.);
   sk+=on*fade*(1.-smoothstep(r*.4,r,d))*(.5+.5*sin(t*(2.+h(c+5.)*3.)+h(c)*20.));
  }
  float hz=smoothstep(.3,.75,fbm(vec2(pf.x/300.-t*.5,pf.y/160.+t*.03)))*.22;
  float ah=clamp(hz*sand,0.,.4),asr=clamp(sk*.9*sand,0.,.85);
  vec3 ch=WEATHER_SAND*.6,cs2=min(WEATHER_SAND*1.1+.06,1.);
  if(uStyle>.5){ch=WEATHER_INK_SAND;cs2=WEATHER_INK_SAND;ah*=WEATHER_INK_ALPHA;asr*=WEATHER_INK_ALPHA;}
  acc=vec4(cs2*asr,asr)+vec4(ch*ah,ah)*(1.-asr);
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
