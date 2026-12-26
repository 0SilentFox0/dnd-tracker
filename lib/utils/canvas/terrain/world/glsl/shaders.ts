import { atlasDefines } from '@/lib/constants/terrain/atlas-glsl';
import { GLSL_INK_WASH } from '@/lib/utils/canvas/terrain/ink-wash';
import { GLSL_ATLAS, GLSL_SEA_HELPERS } from '@/lib/utils/canvas/terrain/world/glsl/atlas-glsl';
import { GLSL_FX2 } from '@/lib/utils/canvas/terrain/world/glsl/fx2-glsl';
import { GLSL_LIFT_GROUND } from '@/lib/utils/canvas/terrain/world/glsl/lift-glsl';
import { GLSL_MOTES } from '@/lib/utils/canvas/terrain/world/glsl/motes-glsl';
import { GLSL_WEATHER } from '@/lib/utils/canvas/terrain/world/glsl/weather-glsl';

export const WORLD_VS = `#version 300 es
layout(location=0) in vec2 p;
void main(){gl_Position=vec4(p,0.,1.);}`;

export const BLUR_FS = `#version 300 es
precision highp float;
out vec4 o;
uniform sampler2D uSrc;
uniform vec4 uChan;
uniform vec2 uDir;
uniform vec2 uInv;
uniform float uSigma;
uniform int uRadius;
void main(){
 vec2 uv=gl_FragCoord.xy*uInv;
 float s=max(uSigma,1e-3);
 float k=-.5/(s*s);
 float acc=dot(texture(uSrc,uv),uChan),sum=1.;
 for(int i=1;i<=25;i++){
  if(i>uRadius)break;
  float fi=float(i),wgt=exp(k*fi*fi);
  acc+=wgt*(dot(texture(uSrc,uv+uDir*fi),uChan)+dot(texture(uSrc,uv-uDir*fi),uChan));
  sum+=2.*wgt;
 }
 o=vec4(acc/sum);
}`;

export const GLSL_NOISE = `
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}`;

// Declares no uniforms: the including shader must declare `uPxScale`.
export const GLSL_RING = `
float ring(float r,float t,float w){float d=abs(r-t)/max(fwidth(r),1e-4)/uPxScale;return 1.-smoothstep(w*.5,w*.5+1.,d);}`;

// Four expanding sea rings of width w px; needs ring() and uTime. waves4 is the thin ring, waves4h its wide halo.
export const GLSL_WAVES = `
#define WAVE_HALO_W 4.
float waves4w(float wm,float w){
 float ph=fract(uTime*.12),waves=0.;
 for(int i=0;i<4;i++){float k=float(i)+ph;float t=.48-k*.075;waves+=ring(wm,t,w)*(1.-k/4.)*smoothstep(0.,.35,k);}
 return waves;
}
float waves4(float wm){return waves4w(wm,1.3);}
float waves4h(float wm){return waves4w(wm,WAVE_HALO_W);}`;

export const GLSL_FLAKES = `
float flakes(vec2 px,float t,float cell,float sp,float r){vec2 p=(px+vec2(t*95.,t*38.)*sp+vec2(sin(t*.7+px.y*.01)*10.,0.))/cell;vec2 c=floor(p),f=fract(p)-.5-(vec2(h(c),h(c+5.3))-.5)*.6;
 return (1.-smoothstep(r*.4,r,length(f)))*step(.78,h(c+2.1));}`;

const VIEW = `
uniform vec2 uScene;
uniform vec3 uView;
uniform vec2 uOut;
uniform vec2 uRes;
uniform float uStyle;
uniform float uTime;
uniform float uAnim;`;

export const WORLD_FS = `#version 300 es
precision highp float;
${atlasDefines()}
out vec4 o;
uniform sampler2D uFields;
uniform sampler2D uBiomeA;
uniform sampler2D uBiomeB;
uniform sampler2D uFx;
uniform sampler2D uWater;
uniform sampler2D uBiomeC;
uniform sampler2D uBiomeD;
uniform sampler2D uRelief0;
uniform sampler2D tSea;
uniform highp sampler2DArray uGround;
uniform mediump sampler2D uHeight;
uniform mediump sampler2D uShade;
uniform float uLook;
uniform float uRelief;
uniform float uLift;
uniform float uSeed;
uniform float uPxScale;${VIEW}${GLSL_NOISE}
float field(vec2 uv,vec2 px){float a=texture(uFields,uv).r,b=texture(uFields,uv).g;
 return mix(a,b,.55)+(fbm(px/110.+uSeed)-.5)*.55+(fbm(px/23.+uSeed*1.7)-.5)*.16;}
${GLSL_SEA_HELPERS}
vec3 tex2a(float L,vec2 px,float s){vec3 a=texture(uGround,vec3(px/s,L)).rgb;vec3 b=texture(uGround,vec3(mat2(.8,-.6,.6,.8)*px/(s*.53)+.37,L)).rgb;return mix(a,b,.45);}
${GLSL_INK_WASH}
const vec3 INK=vec3(.27,.18,.1);
const vec3 DEEP_WATER=vec3(.6,.72,.82);
vec3 inkGround(vec3 paper,float L,vec2 px,float s,float k){return inkWash(paper,INK,textureLod(uGround,vec3(.5,.5,L),12.).rgb,tex2a(L,px,s),k,.15);}
float swell(vec2 px,float s,float lo){float y=px.y/s+.22*sin(px.x/(s*1.7)),r=floor(y);return (1.-smoothstep(.08,.2,abs(y-r-.5)))*smoothstep(lo,lo+.08,vn(vec2(px.x/(s*2.6)+r*7.3,r+.5)));}
float bio(float c,vec2 px,float sc,float off){return smoothstep(.42,.58,c+(fbm(px/sc+off)-.5)*.35);}
vec3 cellv(vec2 px,float s,float k){vec2 c=floor(px/s);vec2 jp=c*s+s*.5+(vec2(h(c+k),h(c+k+3.1))-.5)*s*.6;return vec3(px-jp,h(c+k+7.));}
vec2 vor(vec2 p){vec2 i=floor(p),f=fract(p);float d1=8.,d2=8.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y));float d=length(g+vec2(h(i+g),h(i+g+17.3))-f);if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d;}return vec2(d1,d2);}
${GLSL_RING}${GLSL_WAVES}${GLSL_LIFT_GROUND}${GLSL_ATLAS}
void main(){
 vec2 sp=uView.xy+vec2(gl_FragCoord.x,uOut.y-gl_FragCoord.y)/uView.z;
 if(uLift>0.&&uRelief>.5)sp=liftGround(sp);
 vec2 vUv=sp/uScene;
 bool outside=vUv.x<0.||vUv.y<0.||vUv.x>1.||vUv.y>1.;
 vec2 px=vUv*uRes;float n=fbm(px/140.+uSeed*.3),n2=fbm(px/9.);
 float f=field(vUv,px);float aa=fwidth(f);
 float land=smoothstep(.5-aa,.5+aa,f);
 float dpx=abs(f-.5)/max(aa,1e-4)/uPxScale;
 float sh=field(vUv-vec2(4.,5.)/uRes,px-vec2(4.,5.));float shadow=smoothstep(.45,.55,sh)*(1.-land);
 vec4 fl4=texture(uFields,vUv),bA=texture(uBiomeA,vUv),bB=texture(uBiomeB,vUv);
 float w=fl4.b+(n-.5)*.18*GLOW_SEA_NOISE;float wm=fl4.g+(n-.5)*.25;
 float dm=bA.r+(fbm(px/40.)-.5)*.35,sm=bA.g+(fbm(px/45.+9.)-.5)*.35;
 float des=smoothstep(.42,.58,dm),snw=smoothstep(.42,.58,sm);
 float fo=bA.b,mo=bA.a;
 float swp=bio(bB.r,px,38.,4.),jun=bio(bB.g,px,44.,6.),sav=bio(bB.b,px,52.,8.),vol=bio(bB.a,px,36.,2.);
 vec4 bC=texture(uBiomeC,vUv);float cry=texture(uFx,vUv).a;
 float bad=bio(bC.r,px,41.,21.),ash=bio(bC.g,px,39.,23.),stp=smoothstep(STEPPE_LO,STEPPE_HI,bC.b+(fbm(px/47.+25.)-.5)*.35),gmo=bio(bC.a,px,43.,27.),crs=bio(cry,px,37.,29.);
 vec4 bD=texture(uBiomeD,vUv);
 float nec=bio(bD.r,px,45.,31.),cav=bio(bD.g,px,41.,33.);
 float inner=1.-smoothstep(.5,.75,fl4.g+(n-.5)*.3);
 vec4 wt=texture(uWater,vUv);float lgn=texture(uFx,vUv).b;
 float shF=smoothstep(.42,.58,wt.r+(fbm(px/42.+11.)-.5)*.35),dpF=smoothstep(.42,.58,wt.g+(fbm(px/46.+13.)-.5)*.35),icF=smoothstep(.42,.58,wt.b+(fbm(px/40.+15.)-.5)*.35),cuF=smoothstep(.42,.58,wt.a+(fbm(px/44.+17.)-.5)*.35),lgF=smoothstep(.42,.58,lgn+(fbm(px/38.+19.)-.5)*.35);
 w=max(w,shF*.9);w*=1.-dpF*.9;
 float calm=1.-max(dpF,icF);
 vec3 col;
 if(uStyle<.5){
  if(uLook>.5){col=atlasColor(px,vUv,land,w,wm,dpx,f,shadow,calm,n,snw,des,swp,jun,sav,vol,bad,ash,stp,gmo,crs,nec,cav,fo,icF,cuF,lgF);}else{
  vec3 sea=tex2(tSea,px,300.);float sl=lum(sea);
  vec3 deep=vec3(.13,.29,.42),shal=vec3(.33,.58,.64);
  float ft=uTime*(1.-.6*cuF),fz=1.+.5*cuF;float flow=fbm(px/(150.*fz)+vec2(ft*.035,ft*.02))+fbm(px/(70.*fz)-vec2(ft*.05,-ft*.03))*.5;
  vec3 water=mix(deep,shal,smoothstep(.02,.42,w))*(.85+.3*sl)*(.82+.28*flow);
  float ph=fract(uTime*.12),waves=0.;
  for(int i=0;i<4;i++){float k=float(i)+ph;float t=.48-k*.075;waves+=ring(wm,t,1.3)*(1.-k/4.)*smoothstep(0.,.35,k);}
  water=mix(water,vec3(.8,.92,.92),waves*.6*uAnim*calm);
  vec2 ice=vor(px/34.);float crk=1.-smoothstep(0.,.08,ice.y-ice.x);
  water=mix(water,mix(vec3(.86,.92,.96),vec3(.42,.62,.78),crk*.85),icF*.95);
  float cg=smoothstep(.8,.88,fbm(px/(9.*fz)+vec2(ft*.2,ft*.12))*fbm(px/(30.*fz)-ft*.03)*1.9);
  water=mix(water,water*.3+vec3(.08,.12,.10)*.7,cuF*.85);
  water=mix(water,vec3(.35,.55,.2),cg*cuF*.6);
  water=mix(water,vec3(.25,.72,.70)*(.9+.2*sl),lgF*.85);
  water=mix(water,vec3(.2,.45,.3),lgF*smoothstep(.55,.7,fbm(px/18.+5.))*.5);
  float gl=smoothstep(.84,.9,fbm(px/7.+vec2(uTime*.4,uTime*.25))*fbm(px/40.-uTime*.05)*1.9);
  water+=gl*.18*uAnim*(1.-land)*smoothstep(.0,.25,w);
  water=mix(water,vec3(.86,.93,.9),(1.-smoothstep(1.,6.,dpx))*(1.-land)*.55);
  water*=1.-shadow*.35;
  vec3 g=mix(tex2a(0.,px,210.),tex2a(1.,px,260.),smoothstep(.35,.65,n));
  g=mix(g,vec3(.42,.56,.25)*(.7+.6*lum(g)),.3);
  vec3 gr=g;
  gr=mix(gr,mix(tex2a(6.,px,250.),vec3(.72,.66,.38),.15),sav*.9);
  gr=mix(gr,mix(tex2a(11.,px,240.),tex2a(12.,px,280.),smoothstep(.35,.65,n)),stp*.92);
  gr=mix(gr,tex2a(5.,px,200.)*vec3(.9,1.,.85),jun*.92);
  gr=mix(gr,tex2a(4.,px,220.)*vec3(.8,.88,.7),swp*.92);
  gr=mix(gr,mix(tex2a(2.,px,240.),vec3(.86,.68,.38),.2),des*.95);
  gr=mix(gr,mix(tex2a(8.,px,230.),tex2a(9.,px,270.),smoothstep(.35,.65,n)),bad*.95);
  gr=mix(gr,tex2a(10.,px,230.),ash*.95);
  vec3 vc=tex2a(7.,px,190.);vc*=clamp(lum(g)*.55/max(lum(vc),.01),1.,4.);
  gr=mix(gr,vc,vol*.95);
  vec3 gm=tex2a(13.,px,220.);
  gr=mix(gr,gm,gmo*.95);
  gr+=vec3(.1,.55,.4)*smoothstep(.5,.85,lum(gm))*(.3+.3*sin(uTime*1.6+fbm(px/60.)*9.))*gmo*uAnim;
  vec3 cs=mix(mix(tex2a(14.,px,200.),tex2a(15.,px,240.),smoothstep(.3,.6,n)),tex2a(16.,px,280.),smoothstep(.55,.8,fbm(px/80.+3.)));
  vec3 spk=cellv(px,7.,31.);
  gr=mix(gr,cs,crs*.95);
  gr+=vec3(.7,.85,1.)*(1.-smoothstep(.4,1.4,length(spk.xy)))*step(.8,spk.z)*(.5+.5*sin(uTime*3.+spk.z*40.))*crs*uAnim;
  gr=mix(gr,mix(tex2a(3.,px,240.),vec3(.92,.95,.98),.45),snw*.95);
  gr=mix(gr,tex2a(17.,px,200.)*vec3(.95,.9,.82)+.15,mo*.5*(1.-snw));
  gr*=1.-fo*.22;
  gr=mix(gr,vec3(.87,.79,.58),inner*.45*(1.-snw));
  gr*=.88+.24*n;
  float hl=smoothstep(.3,.6,texture(uFx,vUv).g+(fbm(px/50.+3.)-.5)*.3);
  float crack=1.-smoothstep(0.,.035,abs(fbm(px/38.)-.5));
  float pulse=.65+.35*sin(uTime*2.+fbm(px/90.)*12.);
  gr=mix(gr,tex2a(17.,px,180.)*.45,hl);
  gr=mix(gr,vec3(1.,.42,.08)*1.3,hl*crack*pulse);
  col=mix(water,gr,land);
  col=mix(col,vec3(.16,.16,.11),(1.-smoothstep(.6,1.6,dpx)));
  }
 }else{
  vec3 paper=vec3(.9,.83,.67)*(.9+.14*fbm(px/60.))*(.97+.05*n2);
  vec3 water=paper*vec3(.93,.92,.88);
  float ph=fract(uTime*.07),waves=0.;
  float rc=6.+2.*shF-4.*dpF;
  for(int i=0;i<8;i++){float k=float(i)+ph;float t=.5-k*.058;waves+=ring(wm,t,.9)*max(1.-k/6.,0.)*smoothstep(0.,.35,k)*step(float(i)+.5,rc);}
  vec3 ink=INK;
  water=mix(water,ink,swell(px,15.,.62)*.18*calm*(1.-shF));
  vec3 sd=cellv(px,7.,23.);water=mix(water*(1.+.04*shF),ink,(1.-smoothstep(.4,1.,length(sd.xy)))*step(.45,sd.z)*shF*.5);
  water=mix(water,ink,swell(px,8.,.3)*dpF*.32);
  water=mix(water,ink,waves*.55*uAnim*(1.-icF));
  vec2 ice=vor(px/34.);float crk=1.-smoothstep(0.,.07,ice.y-ice.x);
  water=mix(water,ink,icF*crk*.8);
  vec2 wc=floor(px/5.);vec2 wj=wc*5.+2.5+(vec2(h(wc),h(wc+3.1))-.5)*3.;
  water=mix(water,ink,(1.-smoothstep(.5,1.1,length(px-wj)))*step(.35,h(wc+7.))*cuF*.7);
  water=mix(water,ink,step(.8,fract((px.x*.6+px.y)/6.+sin(px.x/11.)*.3))*lgF*.3);
  water*=1.-shadow*.12;
  vec3 land0=paper*vec3(1.02,1.,.96);
  vec3 gr=inkGround(land0,0.,px,210.,.3);
  gr=mix(gr,inkGround(land0,6.,px,250.,.9),sav*.9);
  gr=mix(gr,inkGround(land0,11.,px,240.,.9),stp*.9);
  gr=mix(gr,inkGround(land0,5.,px,200.,1.),jun*.92);
  gr=mix(gr,inkGround(land0,4.,px,220.,.9),swp*.92);
  gr=mix(gr,inkGround(land0,2.,px,240.,.8),des*.95);
  gr=mix(gr,inkGround(land0,8.,px,230.,.9),bad*.95);
  gr=mix(gr,inkGround(land0,10.,px,230.,.9),ash*.95);
  gr=mix(gr,inkGround(land0,7.,px,190.,1.),vol*.95);
  gr=mix(gr,inkGround(land0,13.,px,220.,.9),gmo*.95);
  gr=mix(gr,inkGround(land0,14.,px,200.,.9),crs*.95);
  gr=mix(gr,inkGround(land0,17.,px,200.,1.),nec*.95);
  gr=mix(gr,inkGround(land0,18.,px,200.,1.),cav*.95);
  vec3 dt=cellv(px,5.,0.);float st=(1.-smoothstep(.5,1.1,length(dt.xy)))*step(.55,dt.z)*des;gr=mix(gr,ink,st*.6);
  gr=mix(gr,inkGround(paper*1.1,3.,px,240.,.6),snw*.95);
  gr=mix(gr,ink,step(.7,fract(px.y/4.))*swp*.3);
  vec2 bv=vor(px/26.);gr=mix(gr,ink,(1.-smoothstep(0.,.06,bv.y-bv.x))*bad*.6);
  vec3 ad=cellv(px,6.,11.);gr=mix(gr,ink,(1.-smoothstep(.4,.9,length(ad.xy)))*step(.8,ad.z)*ash*.55);
  vec3 sk=cellv(px,7.,13.);gr=mix(gr,ink,step(abs(sk.x),.6)*step(abs(sk.y+1.),2.2)*step(.7,sk.z)*stp*.6);
  vec3 mc=cellv(px,9.,17.);gr=mix(gr,ink,(1.-smoothstep(.3,.8,abs(length(mc.xy)-2.4)))*step(.4,mc.z)*gmo*.55);
  vec3 dc=cellv(px,8.,19.);gr=mix(gr,ink,(1.-smoothstep(.3,.8,abs(abs(dc.x)+abs(dc.y)-2.6)))*step(.4,dc.z)*crs*.6);
  float hat=step(.5,fract((px.x+px.y)/5.))*inner*.35;gr=mix(gr,ink,hat*.35);
  float hl=smoothstep(.3,.6,texture(uFx,vUv).g+(fbm(px/50.+3.)-.5)*.3);
  float crack=1.-smoothstep(0.,.03,abs(fbm(px/38.)-.5));
  gr=mix(gr,mix(ink,vec3(.75,.2,.05),.5+.5*sin(uTime*2.)),hl*crack);
  gr=mix(gr,gr*vec3(.85,.7,.55),hl*.5);
  col=mix(water,gr,land);
  col=mix(col,ink,(1.-smoothstep(1.,2.2,dpx)));
  if(uLook>.5){
   float slope=uRelief>.5?texture(uShade,vUv).a:0.;
   float hp=(px.x-px.y)/4.5,hw=fwidth(hp);float hs=smoothstep(.55-hw,.55+hw,fract(hp))*(1.-smoothstep(.3,.6,hw))*smoothstep(.6,1.,slope+(fbm(px/32.)-.5)*.35)*land;
   col=mix(col,ink,hs*.3);
   float cd=cloudDen(vUv,px);
   float dash=step(.5,fract((px.x+px.y)/7.))*smoothstep(.1,.35,cd)*(1.-smoothstep(.55,.8,cd))*(1.-smoothstep(.3,.6,fwidth((px.x+px.y)/7.)));
   col=mix(col,ink,dash*.25);
  }
 }
 if(uStyle<.5)col*=mix(vec3(1.),DEEP_WATER,smoothstep(.2,.8,wt.g+(fbm(px/46.+13.)-.5)*.35)*(1.-land));
 o=outside?vec4(0):vec4(col,1);
}`;

// Blizzard (fxSample.r) and hell (fxSample.g) passes; the including shader defines fxSample and VIEW uniforms.
export const GLSL_FX = `
vec4 fxAccum(vec2 px,vec2 vUv,float t){
 vec4 acc=vec4(0);
 float b=uAnim*smoothstep(.12,.55,fxSample(vUv).r+(fbm(px/70.+t*.05)-.5)*.35);
 if(b>.001){mat2 R=mat2(.94,-.34,.34,.94);vec2 q=R*px;
  float haze=fbm(px/180.-vec2(t*.25,t*.1));float streak=smoothstep(.45,.8,fbm(vec2(q.x/160.-t*1.6,q.y/7.)));
  vec2 pf=px/uFxPx;float fl=flakes(pf,t,22.,1.,.09)+flakes(pf,t,14.,.7,.1)*.8+flakes(pf,t,36.,1.4,.07);
  float a=b*clamp(haze*.3+streak*.12+fl*.5,0.,1.);vec3 c=uStyle>.5?vec3(.97,.95,.9):vec3(.93,.97,1.);acc+=vec4(c*a,a);}
 float hm=uAnim*smoothstep(.12,.55,fxSample(vUv).g+(fbm(px/60.)-.5)*.35);
 if(hm>.001){float fl=fbm(vec2(px.x/34.,px.y/48.+t*1.7))*fbm(vec2(px.x/90.,px.y/120.+t*.6))*2.;
  float fire=hm*smoothstep(.38,.75,fl+(hm-.5)*.35);
  vec3 fc=mix(vec3(.9,.18,.02),vec3(1.,.82,.3),smoothstep(.5,.9,fl));
  float smoke=hm*smoothstep(.3,.8,fbm(px/90.+vec2(t*.05,t*.35)))*.35;
  vec2 pe=px/uFxPx;vec2 e=(pe+vec2(sin(t+pe.y*.03)*6.,t*55.))/16.;vec2 ec=floor(e),ef=fract(e)-.5;float ember=hm*(1.-smoothstep(.03,.09,length(ef)))*step(.82,h(ec))*(.5+.5*sin(t*6.+h(ec)*30.));
  vec4 s=vec4(vec3(.12,.08,.07)*smoothstep(.0,1.,smoke),smoke);acc=acc+s*(1.-acc.a);
  float fa=clamp(fire*.85+ember,0.,1.);vec3 col=mix(fc,vec3(1.,.7,.25),ember);acc=vec4(col*fa,fa)+acc*(1.-fa);
  float glow=hm*.18*(.8+.2*sin(t*3.));acc=vec4(vec3(1.,.35,.05)*glow,glow*.6)+acc*(1.-glow*.6);}
 return acc;
}`;

export const WORLD_FX_FS = `#version 300 es
precision highp float;
${atlasDefines()}
out vec4 o;
uniform sampler2D uFx;
uniform sampler2D uFx2;
uniform sampler2D uFields;
uniform sampler2D uBiomeC;
uniform sampler2D uBiomeD;
uniform sampler2D uBiomeA;
uniform float uLook;
uniform float uFxPx;${VIEW}${GLSL_NOISE}
${GLSL_FLAKES}${GLSL_MOTES}${GLSL_WEATHER}
vec4 fxSample(vec2 uv){return texture(uFx,uv);}
vec4 fx2Sample(vec2 uv){return texture(uFx2,uv);}
float fx2Land(vec2 uv){vec4 fl=texture(uFields,uv);return uLook*smoothstep(.45,.55,mix(fl.r,fl.g,.55));}
${GLSL_FX}${GLSL_FX2}
void main(){
 vec2 sp=uView.xy+vec2(gl_FragCoord.x,uOut.y-gl_FragCoord.y)/uView.z;
 vec2 vUv=sp/uScene;
 if(vUv.x<0.||vUv.y<0.||vUv.x>1.||vUv.y>1.){o=vec4(0);return;}
 vec2 px=vUv*uRes;vec4 acc=fxAll(px,vUv,uTime);
#if MOTES_ON
 acc=fx2ov(acc,motes(px,uTime,smoothstep(.15,.65,texture(uBiomeD,vUv).r),smoothstep(.15,.65,texture(uBiomeC,vUv).a))*uAnim*fx2Land(vUv));
#endif
#if WEATHER_ON
 vec4 ba=texture(uBiomeA,vUv);
 acc=fx2ov(acc,weather(px,uTime,smoothstep(.3,.7,ba.r),smoothstep(.3,.7,ba.g))*uAnim*fx2Land(vUv));
#endif
 float e=length((vUv-.5)*2.)/1.41421;
 float vg=(uStyle>.5?smoothstep(.55,1.,e)*.45:smoothstep(.65,1.,e)*.35)*(1.-uLook);
 vec3 vc=uStyle>.5?vec3(70.,40.,10.)/255.:vec3(0);
 acc=vec4(vc*vg,vg)+acc*(1.-vg);
 o=acc;
}`;
