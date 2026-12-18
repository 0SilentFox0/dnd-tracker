// Height texture decode shared by the shade pass, the ground search and the vertex lift; needs `uHeight` declared first.
export const GLSL_HT = `
float hgt(ivec2 c){
 ivec2 s=textureSize(uHeight,0);
 vec4 t=texelFetch(uHeight,clamp(c,ivec2(0),s-1),0)*255.;
 return (t.r*256.+t.g)/65535.*2.;
}
float hgtB(vec2 p){
 vec2 f=floor(p);
 vec2 w=p-f;
 ivec2 i=ivec2(f);
 return mix(mix(hgt(i),hgt(i+ivec2(1,0)),w.x),mix(hgt(i+ivec2(0,1)),hgt(i+ivec2(1,1)),w.x),w.y);
}`;

const LIFT_AT = `
float liftAt(vec2 sp){return hgtB(sp/uScene*vec2(textureSize(uHeight,0))-.5)*uLift*uScene.y;}`;

// Fragment side: needs uHeight, uScene, uLift and the RELIEF_LIFT_STEPS define; scene point on screen -> ground point.
export const GLSL_LIFT_GROUND = `${GLSL_HT}${LIFT_AT}
vec2 liftGround(vec2 sp){
 float stp=2.*uLift*uScene.y/RELIEF_LIFT_STEPS;
 for(int i=int(RELIEF_LIFT_STEPS)-1;i>0;i--){
  vec2 g=vec2(sp.x,sp.y+float(i)*stp);
  if(g.y-liftAt(g)<=sp.y)return g;
 }
 return sp;
}`;

// Vertex side: raises an anchor by the terrain height under it; uLift = 0 leaves coordinates untouched.
export const GLSL_LIFT_VERTEX = `
uniform highp sampler2D uHeight;
uniform vec2 uScene;
uniform float uLift;${GLSL_HT}${LIFT_AT}
float liftBase(vec2 sp){return uLift>0.?liftAt(sp):0.;}`;
