import { atlasDefines } from '@/lib/constants/terrain/atlas';
import { GLSL_NOISE, WORLD_VS } from '@/lib/utils/canvas/terrain/world/shaders';

export { WORLD_VS as RELIEF_VS };

const HEAD = `#version 300 es
precision highp float;
${atlasDefines()}
out vec4 o;
uniform vec2 uOut;
uniform float uSeed;`;

export const HEIGHT_FS = `${HEAD}
uniform sampler2D uFields;
uniform sampler2D uBiomeA;
uniform sampler2D uRelief0;${GLSL_NOISE}
float mnt(vec2 uv){return texture(uBiomeA,uv).a;}
void main(){
 vec2 uv=gl_FragCoord.xy/uOut;
 vec4 f=texture(uFields,uv);
 if(f.r<.5){o=vec4(0.,0.,0.,1.);return;}
 float m=mnt(uv),hl=texture(uRelief0,uv).r;
 vec2 e=3./uOut;
 vec2 g=vec2(mnt(uv+vec2(e.x,0.))-mnt(uv-vec2(e.x,0.)),mnt(uv+vec2(0.,e.y))-mnt(uv-vec2(0.,e.y)));
 vec2 n=length(g)>1e-4?normalize(g):vec2(1.,0.);
 vec2 t=vec2(-n.y,n.x);
 vec2 p=uv*vec2(uOut.x/uOut.y,1.)*48.+uSeed;
 vec2 q=vec2(dot(p,t)/3.,dot(p,n));
 float ridged=1.-abs(2.*fbm(q)-1.);
 float base=smoothstep(.5,1.,f.b)*(RELIEF_BASE+.12*fbm(p*.12+9.)+.05*fbm(p*.6));
 float hills=RELIEF_HILLS*hl*(.6+.8*fbm(p*.5));
 float mount=RELIEF_MOUNT*pow(m,RELIEF_SPINE_POW)*((1.-RELIEF_RIDGE_MIX)+RELIEF_RIDGE_MIX*2.*ridged);
 float v16=floor(clamp((base+hills+mount+RELIEF_CANOPY*smoothstep(CANOPY_LO,CANOPY_HI,texture(uBiomeA,uv).b))/2.,0.,1.)*65535.+.5);
 float hi=floor(v16/256.);
 o=vec4(hi/255.,(v16-hi*256.)/255.,0.,1.);
}`;

export const SHADE_FS = `${HEAD}
uniform sampler2D uHeight;
float ht(ivec2 c){
 ivec2 s=textureSize(uHeight,0);
 vec4 t=texelFetch(uHeight,clamp(c,ivec2(0),s-1),0)*255.;
 return (t.r*256.+t.g)/65535.*2.;
}
float htB(vec2 p){
 vec2 f=floor(p);
 vec2 w=p-f;
 ivec2 i=ivec2(f);
 return mix(mix(ht(i),ht(i+ivec2(1,0)),w.x),mix(ht(i+ivec2(0,1)),ht(i+ivec2(1,1)),w.x),w.y);
}
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy);
 float z=RELIEF_Z_PX*max(uOut.x,uOut.y);
 float h0=ht(c);
 vec2 d=vec2(ht(c+ivec2(1,0))-ht(c-ivec2(1,0)),ht(c+ivec2(0,1))-ht(c-ivec2(0,1)))*.5*z;
 vec3 L=normalize(ATLAS_LIGHT);
 float lam=clamp(dot(normalize(vec3(-d,1.)),L),0.,1.);
 float sh=1.;
 vec2 dir=normalize(L.xy);
 float slopeUp=L.z/max(length(L.xy),1e-3);
 for(int i=1;i<=int(SHADOW_STEPS);i++){
  float dist=SHADOW_STEP*float(i);
  float clear=h0*z+dist*slopeUp-htB(vec2(c)+dir*dist)*z+SHADOW_BIAS;
  float occ=1.-clamp(SHADOW_PENUMBRA_K*clear/dist,0.,1.);
  sh=min(sh,1.-occ*clamp(1.-dist/SHADOW_FADE_DIST,0.,1.));
 }
 float avg=0.;
 for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++)avg+=ht(c+ivec2(i,j));
 float cav=clamp(.5+(h0-avg/25.)*z*.25,0.,1.);
 o=vec4(lam,sh,cav,clamp(length(d),0.,1.));
}`;
