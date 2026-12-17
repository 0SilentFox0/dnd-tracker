export const BUILDING_VS = `#version 300 es
in vec2 corner;
in vec4 iA;
in vec4 iB;
in vec4 iC;
in vec4 iD;
uniform vec3 uView;
uniform vec2 uOut;
out vec2 vLocal;
out vec4 vA;
out vec4 vB;
out vec4 vC;
out vec4 vD;
out vec2 vWorld;
void main(){
  float pad=length(iC.yz)+3.;
  vec2 half_=iA.zw*.5+pad;
  vec2 local=(corner*2.-1.)*half_;
  float cs=cos(iB.x),sn=sin(iB.x);
  vec2 world=iA.xy+vec2(local.x*cs-local.y*sn,local.x*sn+local.y*cs);
  vLocal=local;vA=iA;vB=iB;vC=iC;vD=iD;vWorld=world;
  vec2 s=(world-uView.xy)*uView.z;
  gl_Position=vec4(s.x/uOut.x*2.-1.,1.-s.y/uOut.y*2.,0.,1.);
}`;

export const BUILDING_FS = `#version 300 es
precision highp float;
in vec2 vLocal;
in vec4 vA;
in vec4 vB;
in vec4 vC;
in vec4 vD;
in vec2 vWorld;
out vec4 o;
uniform sampler2D uRoofs;
uniform float uRoofCount;
uniform float uZoom;
const vec2 LIGHT=vec2(-.55,-.83);
const float TILE=48.;

float sdBox(vec2 p,vec2 c,vec2 h){vec2 q=abs(p-c)-h;return length(max(q,0.))+min(max(q.x,q.y),0.);}

float sdShape(vec2 p,vec2 h,int shape){
  if(shape==1){
    return min(sdBox(p,vec2(0.,-h.y*.5),vec2(h.x,h.y*.5)),sdBox(p,vec2(-h.x*.5,h.y*.5),vec2(h.x*.5,h.y*.5)));
  }
  if(shape==2){return (length(p/h)-1.)*min(h.x,h.y);}
  return sdBox(p,vec2(0.),h);
}

void main(){
  vec2 h=vA.zw*.5;
  int shape=int(vB.y+.5);
  float px=1./uZoom;
  float d=sdShape(vLocal,h,shape);
  float cover=clamp(.5-d*uZoom,0.,1.);
  vec2 sh=vC.yz;
  float cs=cos(-vB.x),sn=sin(-vB.x);
  vec2 shLocal=vec2(sh.x*cs-sh.y*sn,sh.x*sn+sh.y*cs);
  float ds=sdShape(vLocal-shLocal,h,shape);
  float shadow=vC.w*clamp(.5-ds*uZoom,0.,1.)*(1.-cover);
  if(cover<=0.){o=vec4(0.,0.,0.,shadow);return;}

  bool ink=vD.x>.5;
  bool alongX=vA.z>=vA.w;
  vec2 rl=alongX?vLocal:vec2(vLocal.y,-vLocal.x);
  float across=rl.y;
  float cr=cos(vC.x),sr=sin(vC.x);
  vec2 ridgeN=vec2(-sr,cr)*sign(across);
  float lit=dot(ridgeN,normalize(LIGHT));
  float idx=floor(vB.z+.5);
  vec2 uv=rl/TILE+vD.z*7.;
  vec3 tex=texture(uRoofs,vec2(fract(uv.x),(idx+fract(uv.y))/uRoofCount)).rgb;

  vec3 col;
  if(ink){
    float lum=dot(tex,vec3(.299,.587,.114));
    col=vec3(.9,.84,.7)*(.82+.3*lum);
    float hatch=step(.5,fract((vWorld.x+vWorld.y)/max(3.5,3.*px)));
    col=mix(col,vec3(.27,.19,.1),hatch*clamp(-lit,0.,1.)*.55);
  }else{
    col=tex*(1.+lit*.28);
  }
  float ridge=1.-smoothstep(0.,max(1.4,1.5*px),abs(across));
  col=mix(col,ink?vec3(.27,.19,.1):col*.55,ridge*.7);
  float edge=smoothstep(-1.6*max(1.,px),-.4*max(1.,px),d);
  vec3 line=ink?vec3(.27,.19,.1):vec3(.12,.09,.06);
  col=mix(col,line,edge*(ink?.9:.6));
  float a=cover;
  o=vec4(col*a,a+shadow*(1.-a));
}`;
