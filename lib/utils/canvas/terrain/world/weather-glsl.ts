// Premultiplied sandstorm (streaks and haze over sand) and blizzard (wind-driven flakes and haze over snow); needs h(), fbm(), uStyle, uFxPx, uTime and the WEATHER_* defines.
export const GLSL_WEATHER = `
vec4 weather(vec2 px,float t,float sand,float snow){
 vec4 acc=vec4(0);
 vec2 pf=px/uFxPx;
 if(sand>.03){
  vec2 cell=vec2(WEATHER_STREAK_L,WEATHER_STREAK_L*.24);
  vec2 g=(pf-vec2(t*150.,-t*14.))/cell;vec2 c=floor(g);
  float on=step(h(c+7.3),.45*smoothstep(.1,.6,sand));
  vec2 pos=vec2(.25+.5*h(c+1.1),.2+.6*h(c+4.7));
  vec2 d=(g-c-pos)*cell;
  float k=exp(-d.x*d.x/(2.*cell.x*cell.x*.05)-d.y*d.y/(2.*3.4*3.4));
  float s=on*k*(.55+.45*sin(t*2.5+h(c)*20.));
  float hz=smoothstep(.3,.75,fbm(vec2(pf.x/300.-t*.5,pf.y/160.+t*.03)))*.3;
  float ah=clamp(hz*sand,0.,.5),asr=clamp(s*.9*sand,0.,.8);
  vec3 ch=WEATHER_SAND*.6,cs=min(WEATHER_SAND*1.1+.06,1.);
  if(uStyle>.5){ch=WEATHER_INK_SAND;cs=WEATHER_INK_SAND;ah*=WEATHER_INK_ALPHA;asr*=WEATHER_INK_ALPHA;}
  acc=vec4(cs*asr,asr)+vec4(ch*ah,ah)*(1.-asr);
 }
 if(snow>.03){
  vec3 col=WEATHER_SNOW;float wa=0.;
  for(int i=0;i<2;i++){
   float sc=float(i)*.55+1.;
   vec2 cell=vec2(26.,26.)*sc;
   vec2 q=(pf+vec2(t*(95.+40.*float(i)),-t*(46.+20.*float(i)))+vec2(sin(t*.8+pf.y*.02)*12.,0.))/cell;
   vec2 c=floor(q);
   vec2 pos=vec2(.2+.6*h(c+float(i)*3.1),.2+.6*h(c+5.9+float(i)));
   vec2 d=(q-c-pos)*cell;
   vec2 wd=normalize(vec2(-.9,.42));
   float al=dot(d,wd),pe=dot(d,vec2(-wd.y,wd.x));
   float f=exp(-al*al/(2.*7.*7.)-pe*pe/(2.*2.1*2.1*sc));
   wa+=step(h(c+17.3),.5*smoothstep(.1,.6,snow))*f;
  }
  float hz=smoothstep(.4,.85,fbm(vec2(pf.x/200.+t*.9,pf.y/110.-t*.3)))*.3;
  float a=clamp((wa*1.+hz)*snow,0.,.85);
  if(uStyle>.5){col=WEATHER_INK_SNOW;a*=WEATHER_INK_ALPHA;}
  acc=acc+vec4(col*a,a)*(1.-acc.a);
 }
 return acc;
}`;
