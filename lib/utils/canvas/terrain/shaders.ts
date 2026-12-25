import { atlasDefines } from '@/lib/constants/terrain/atlas-glsl';
import { GLSL_INK_WASH } from '@/lib/utils/canvas/terrain/ink-wash';
import { GLSL_LIFT_VERTEX } from '@/lib/utils/canvas/terrain/world/lift-glsl';

export const FULLSCREEN_VS = `#version 300 es
in vec2 p;
void main(){gl_Position=vec4(p,0.,1.);}`;

/** Scene px one repeat of a material texture covers. */
export const LAYER_TILE_PX = 256;

const layerFs = (end: string) => `#version 300 es
precision highp float;
out vec4 o;
uniform sampler2D uMask;
uniform sampler2D uTex;
uniform vec4 uChan;
uniform vec3 uPal0;
uniform vec3 uPal1;
uniform vec3 uPal2;
uniform int uEdge;
uniform float uShadow;
uniform float uWash;
uniform float uStyle;
uniform float uBase;
uniform float uSeed;
uniform vec2 uScene;
uniform vec3 uView;
uniform vec2 uOut;

float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}

float field(vec2 uv,vec2 px){
  return dot(texture(uMask,uv),uChan)+(fbm(px/110.+uSeed)-.5)*.45+(fbm(px/23.+uSeed*1.7)-.5)*.12;
}

vec3 tex2(vec2 px){
  vec3 a=texture(uTex,px/${LAYER_TILE_PX}.).rgb;
  vec3 b=texture(uTex,mat2(.8,-.6,.6,.8)*px/136.+.37).rgb;
  return mix(a,b,.45);
}
${GLSL_INK_WASH}

vec3 surface(vec2 px,float n){
  if(uStyle>.5){
    vec3 paper=uPal0*(.9+.14*fbm(px/60.))*(.97+.05*h(floor(px)));
    return inkWash(paper,uPal2*.75,textureLod(uTex,vec2(.5),12.).rgb,tex2(px),1.-uWash,.28);
  }
  vec3 c=mix(tex2(px),uPal0,uWash)*(.88+.24*n);
  c=mix(c,uPal1,smoothstep(.6,.85,n)*.25);
  return mix(c,uPal2,smoothstep(.4,.15,n)*.25);
}

void main(){
  vec2 px=uView.xy+vec2(gl_FragCoord.x,uOut.y-gl_FragCoord.y)/uView.z;
  vec2 uv=px/uScene;
  if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.){o=vec4(0.);return;}
  float n=fbm(px/140.+uSeed*.3);
  vec3 col=surface(px,n);
  if(uBase>.5){o=vec4(col,1.);return;}

  float f=field(uv,px);
  float aa=max(fwidth(f),1e-4);
  float lo=.5-aa,hi=.5+aa;
  if(uEdge==1){lo-=.08;hi+=.08;}
  float a=smoothstep(lo,hi,f);
  float d=(f-.5)/aa/uView.z;
  float ringW=max(1./uView.z,1.);
  float ring=1.-smoothstep(.5,.5+ringW,abs(d));
${end}}`;

export const LAYER_FS = layerFs(`  vec3 prem;
  float alpha=a;

  if(uStyle>.5){
    float inner=1.-smoothstep(.5,.8,f);
    float hat=step(.5,fract((px.x+px.y)/5.))*inner*.35;
    col=mix(col,uPal2,hat);
    float ringOut=0.;
    if(uEdge!=0){col=mix(col,uPal2,ring);ringOut=ring*(1.-a);}
    prem=col*a+uPal2*ringOut;
    alpha=a+ringOut;
  }else if(uEdge==2){
    vec3 shal=mix(uPal1,vec3(.85,.93,.92),.35);
    col=mix(shal,col,smoothstep(0.,.3,f-.5));
    col=mix(col,vec3(.86,.93,.9),(1.-smoothstep(1.,6.,d))*.55);
    float band=smoothstep(.22,.5,f)*(1.-a)*.55;
    prem=col*a+shal*band;
    alpha=a+band;
  }else if(uEdge==3){
    vec3 dark=vec3(.16,.16,.11);
    col=mix(col,dark,ring);
    float ringOut=ring*(1.-a);
    prem=col*a+dark*ringOut;
    alpha=a+ringOut;
  }else{
    prem=col*a;
  }

  if(uShadow>0.){
    vec2 off=vec2(3.,4.);
    float fs=field(uv-off/uScene,px-off);
    alpha+=uShadow*smoothstep(.45,.55,fs)*(1.-alpha);
  }
  o=vec4(prem,alpha);
`);

/** Alpha only: the part of a material that may move, without the shadow and the shore the painter gives it. */
export const BODY_FS = layerFs(`  float body=uEdge==2?a*smoothstep(0.,.3,f-.5):uEdge==3?a*(1.-ring):a;
  o=vec4(0.,0.,0.,body);
`);

export const STAMP_VS = `#version 300 es
in vec2 corner;
in vec4 iA;
in vec4 iB;
in vec4 iUv;
in vec4 iC;
uniform vec3 uView;
uniform vec2 uOut;
uniform float uShadow;
uniform vec2 uShadowOff;${GLSL_LIFT_VERTEX}
out vec2 vUv;
out vec4 vTint;
out vec2 vLocal;
out float vY;
out float vHue;
void main(){
  vec2 c=corner;
  vHue=iB.z;
  vTint=iC;
  vY=c.y;
  vec2 world;
  if(uShadow>.5){
    if(iC.w<=0.){gl_Position=vec4(2.,2.,2.,1.);vUv=vec2(0.);vLocal=vec2(0.);return;}
    vec2 r=vec2(iA.z*.4,iA.z*.4*.24);
    vLocal=(c*2.-1.)*1.6;
    vUv=vec2(0.);
    // painted images carry transparent padding below the base: tuck the shadow up under the silhouette, or stamps look airborne
    world=iA.xy+vec2(uShadowOff.x,-iA.w*.12)+vLocal*r;
  }else{
    float fx=iB.y>.5?1.-c.x:c.x;
    vUv=mix(iUv.xy,iUv.zw,vec2(fx,c.y));
    vLocal=vec2(0.);
    vec2 local=vec2((c.x-.5)*iA.z,(c.y-1.)*iA.w);
    float cs=cos(iB.x),sn=sin(iB.x);
    world=iA.xy+vec2(local.x*cs-local.y*sn,local.x*sn+local.y*cs);
  }
  world.y-=liftBase(iA.xy);
  vec2 s=(world-uView.xy)*uView.z;
  gl_Position=vec4(s.x/uOut.x*2.-1.,1.-s.y/uOut.y*2.,0.,1.);
}`;

export const STAMP_FS = `#version 300 es
precision highp float;
${atlasDefines()}
in vec2 vUv;
in vec4 vTint;
in vec2 vLocal;
in float vY;
in float vHue;
out vec4 o;
uniform sampler2D uAtlas;
uniform float uShadow;
uniform float uGrade;
uniform float uInk;
vec3 hueRot(vec3 c,float deg){
  float a=radians(deg),cs=cos(a),sn=sin(a);
  float y=dot(c,vec3(.299,.587,.114)),i=dot(c,vec3(.596,-.274,-.322)),q=dot(c,vec3(.211,-.523,.312));
  float i2=i*cs-q*sn,q2=i*sn+q*cs;
  return vec3(y+.956*i2+.621*q2,y-.272*i2-.647*q2,y-1.106*i2+1.703*q2);
}
void main(){
  if(uShadow>.5){
    float d=length(vLocal);
    vec2 aq=vLocal*vec2(1.,1.5);
    vec2 cq=vLocal-vec2(SEAT_CAST_X,SEAT_CAST_Y);
    float ao=SEAT_AO*exp(-dot(aq,aq)*2.2);
    float cs=SEAT_CAST*exp(-dot(cq,cq)*1.4);
    float a=(ao+cs*(1.-ao))*(1.-smoothstep(1.2,1.6,d));
    o=vec4(vec3(.12,.10,.06)*a,a);
    return;
  }
  vec4 c=texture(uAtlas,vUv);
  float g=uGrade*vTint.w;
  if(g>0.&&c.a>0.){
    vec3 lw=vec3(.299,.587,.114);
    vec3 rgb=c.rgb/c.a;
    bool ink=uInk>.5;
    if(!ink&&abs(vHue)>.5){
      float mx=max(max(rgb.r,rgb.g),rgb.b);
      float sat=(mx-min(min(rgb.r,rgb.g),rgb.b))/max(mx,.01);
      vec3 hc=clamp(abs(mod(mod(vHue,360.)/60.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);
      vec3 rot=clamp(hueRot(rgb,vHue),0.,1.);
      vec3 hf=hc*(dot(rgb,lw)/max(dot(hc,lw),.1));
      rgb=clamp(mix(rot,mix(vec3(dot(rgb,lw)),hf,GLOW_HUE_CHROMA),GLOW_HUE_MIX*(1.-smoothstep(STAMP_HUE_SAT_LO,STAMP_HUE_SAT_HI,sat))),0.,1.);
    }
    if(!ink){
      float lum=dot(rgb,lw);
      rgb=mix(rgb,vec3(lum),STAMP_DESAT*vTint.w);
      rgb=mix(rgb,vTint.rgb*(lum/max(dot(vTint.rgb,lw),.05)),STAMP_TINT_MIX*vTint.w);
      rgb*=mix(1.,STAMP_MUL,vTint.w);
      float l2=dot(rgb,lw);
      rgb+=(mix(l2,.5,.2)-l2)*g;
      rgb+=.05*g*(1.-smoothstep(0.,.4,l2));
    }
    vec2 ts=SEAT_EDGE_PX/vec2(textureSize(uAtlas,0));
    float na=min(min(texture(uAtlas,vUv+vec2(ts.x,0.)).a,texture(uAtlas,vUv-vec2(ts.x,0.)).a),min(texture(uAtlas,vUv+vec2(0.,ts.y)).a,texture(uAtlas,vUv-vec2(0.,ts.y)).a));
    float rim=(1.-na)*g;
    rgb=mix(rgb,rgb*vec3(.55,.5,.42),rim*SEAT_EDGE_DARK);
    float seat=smoothstep(SEAT_FADE_LO,SEAT_FADE_HI,vY)*g;
    if(!ink)rgb=mix(rgb,vTint.rgb*SEAT_GROUND_DARK,seat*SEAT_GROUND_MIX);
    float al=c.a*(1.-seat*SEAT_FADE_A);
    c=vec4(clamp(rgb,0.,1.)*al,al);
  }
  o=c;
}`;
