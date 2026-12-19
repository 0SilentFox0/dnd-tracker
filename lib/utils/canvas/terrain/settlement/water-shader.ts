// Fragment shader of the prototype water (location.html 886-931), input adapted like the world pass: scene px from uView.
export const GLSL_WATER_NOISE = `float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;mat2 R=mat2(.8,.6,-.6,.8);for(int i=0;i<4;i++){s+=a*vn(p);p=R*p*2.03+17.1;a*=.5;}return s/.9375;}
`;

export const SETTLEMENT_WATER_VS = `#version 300 es
layout(location=0) in vec2 p;
void main(){gl_Position=vec4(p,0.,1.);}`;

// The whole water look as a function of scene px, shared by the editor pass and the player layer.
export const GLSL_WATER_COLOR = `vec4 waterColor(vec2 px,vec2 uv,float t){
 vec3 m=texture(uM,uv).rgb;
 if(m.b<.004){return vec4(0.);}
 float sdA=clamp((m.g-.5)*2.,0.,1.),sdB=clamp((m.b-.5)*2.,0.,1.);
 float dd=max(sdA*.9,sdB);
 vec2 f=(texture(uF,uv).rg-.5)*2.;float fl=length(f);vec2 fd=fl>.02?f/fl:vec2(1.,0.);vec2 fp=vec2(-fd.y,fd.x);
 float riv=smoothstep(.3,.8,fl);
 vec2 q=vec2(dot(px,fd)-t*34.,dot(px,fp));
 float st=fbm(vec2(q.x/70.,q.y/9.))*fbm(vec2(q.x/190.+3.,q.y/24.));
 float streak=smoothstep(.2,.5,st)*riv;
 float swirl=fbm(px/90.+vec2(t*.03,-t*.02));
 float rip=fbm(px/34.+vec2(t*.05,-t*.03)+swirl*1.6);
 float ripple=smoothstep(.55,.78,rip)*(1.-riv);
 float ph=sdB*9.+t*.33;
 float ring=smoothstep(.8,1.,sin(ph*6.2832+swirl*4.))*(1.-smoothstep(.0,.85,sdB))*smoothstep(.05,.18,sdB)*(1.-riv)*(.5+.5*vn(px/55.));
 float eb=.07+.04*sin(t*.8+px.x*.03+px.y*.04);
 float foam=(1.-smoothstep(0.,eb,sdA))*smoothstep(.3,.6,fbm(px/10.+t*.12))*(1.-riv*.55);
 vec3 col;
 if(uStyle<.5){
  vec3 sh=vec3(.60,.82,.82),mi=vec3(.34,.62,.71),de=vec3(.21,.44,.58);
  col=mix(sh,mi,smoothstep(0.,.55,dd));col=mix(col,de,smoothstep(.5,1.,dd));
  vec3 fl3=texture(uT,px/420.+vec2(t*.003,0.)+swirl*.01).rgb;
  col=mix(col,fl3*vec3(.85,1.05,1.1),(1.-smoothstep(0.,.5,dd))*.3);
  col+=streak*.1+ripple*.05;col-=smoothstep(.45,.2,rip)*(1.-riv)*.03;
  col=mix(col,vec3(.93,.98,.97),ring*.55);
  col=mix(col,vec3(.95,.99,.98),foam*.8);
  vec2 gc=floor(px/7.);float gh=h(gc);float gl=step(.9,gh)*pow(max(0.,sin(t*2.2+gh*60.)),10.)*(1.-smoothstep(0.,.3,length(fract(px/7.)-.5)));
  col+=gl*.6*smoothstep(.1,.5,dd);
 }else{
  vec3 paper=vec3(.91,.85,.71),wash=vec3(.79,.84,.79),ink=vec3(.27,.19,.10);
  col=mix(paper,wash,.82);col=mix(col,paper,(1.-smoothstep(0.,.4,dd))*.4);
  float c1=abs(fract(dd*7.+vn(px/45.)*.3-t*.03)-.5);
  float cl=(1.-smoothstep(.02,.07,c1))*smoothstep(.07,.3,dd)*(1.-riv);
  float dash=smoothstep(.5,.72,fbm(vec2(q.x/40.,q.y/26.)));
  float rl=(1.-smoothstep(.04,.12,abs(fract(dot(px,fp)/7.+vn(vec2(q.x/80.,0.))*.6)-.5)))*dash*riv;
  float rg=ring*1.0;
  float rpl=smoothstep(.62,.75,rip)*(1.-riv)*.5;
  col=mix(col,ink,clamp(cl*.38+rl*.55+rg*.6+rpl*.4,0.,.75));
 }
 return vec4(col,1.);}`;



export const SETTLEMENT_WATER_FS = `#version 300 es
precision highp float;out vec4 o;uniform sampler2D uM,uF,uT;uniform float uTime,uStyle;uniform vec2 uRes,uOut;uniform float uK;uniform vec3 uView;
` + GLSL_WATER_NOISE + GLSL_WATER_COLOR + `void main(){
 vec2 sp=uView.xy+vec2(gl_FragCoord.x,uOut.y-gl_FragCoord.y)/uView.z;vec2 px=sp/uK;vec2 uv=px/uRes;if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.){o=vec4(0.);return;}
 o=waterColor(px,uv,uTime);}`;

// Player layer: same water over the baked picture, alpha from the calm-water mask (R) so the shore matches the bake; vignette as in the composite.
export const SETTLEMENT_ANIM_FS = `#version 300 es
precision highp float;out vec4 o;uniform sampler2D uM,uF,uT;uniform float uTime,uStyle;uniform vec2 uRes,uOut;
` + GLSL_WATER_NOISE + GLSL_WATER_COLOR + `void main(){
 vec2 uv=vec2(gl_FragCoord.x,uOut.y-gl_FragCoord.y)/uOut;
 vec4 w=waterColor(uv*uRes,uv,uTime);
 float a=smoothstep(.45,.55,texture(uM,uv).r)*w.a;
 float d=length((uv-.5)*2.)/1.41421356;float av=.36*clamp((d-.55)/.45,0.,1.);
 vec3 vig=mix(vec3(10.,15.,5.),vec3(90.,60.,25.),uStyle)/255.;
 o=vec4((w.rgb*(1.-av)+vig*av)*a,a);}`;

const SCENE_PX = `vec2 sp=uView.xy+vec2(gl_FragCoord.x,uOut.y-gl_FragCoord.y)/uView.z;vec2 px=sp/uK;vec2 uv=px/uRes;`;

// Content quad (premultiplied Canvas2D layer inside uRect, in su) plus the prototype vignette (applyStyle, 1095).
export const SETTLEMENT_COMPOSITE_FS = `#version 300 es
precision highp float;out vec4 o;uniform sampler2D uC;uniform vec4 uRect;uniform vec2 uRes,uOut;uniform float uK;uniform vec3 uView,uVig;uniform float uMode;
void main(){
 ${SCENE_PX}
 if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.){o=vec4(0.);return;}
 if(uMode<.5){vec2 cu=(px-uRect.xy)/uRect.zw;if(cu.x<0.||cu.y<0.||cu.x>1.||cu.y>1.){o=vec4(0.);return;}o=texture(uC,cu);return;}
 float d=length((uv-.5)*2.)/1.41421356;float a=.36*clamp((d-.55)/.45,0.,1.);
 o=vec4(uVig*a,a);}`;
