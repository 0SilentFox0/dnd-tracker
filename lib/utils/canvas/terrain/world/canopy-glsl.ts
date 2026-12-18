// Needs the including shader's h(), fbm(), vor() and the atlasDefines() constants.
export const GLSL_CANOPY = `
vec4 vorCell(vec2 p){
 vec2 i=floor(p),f=fract(p);
 vec4 best=vec4(8.,0.,0.,0.);
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
  vec2 g=vec2(float(x),float(y));
  vec2 c=g+vec2(h(i+g),h(i+g+17.3))-f;
  float d=length(c);
  if(d<best.x)best=vec4(d,h(i+g+41.),c);
 }
 return best;
}
vec4 canopy(vec2 px,float forest,float conifer,float jungle,float lambert){
 float cov=smoothstep(CANOPY_LO,CANOPY_HI,forest+(fbm(px/9.)-.5)*CANOPY_EDGE_NOISE);
 if(cov<.01)return vec4(0.);
 vec2 p=px/mix(CANOPY_CROWN_PX,CANOPY_CONIFER_PX,conifer);
 vec4 c=vorCell(p);
 float d=c.x*(1.+conifer*CANOPY_STAR_K*cos(5.*atan(c.w,c.z)));
 vec2 nxy=-c.zw/.7;
 vec3 nrm=vec3(nxy,sqrt(max(1.-dot(nxy,nxy),.02)));
 float lit=clamp(dot(nrm,normalize(ATLAS_LIGHT)),0.,1.);
 lit=mix(lit,lambert,CANOPY_LAMBERT_MIX)*(1.-smoothstep(.45,.9,d));
 vec3 col=mix(PAL_FOREST_DARK,PAL_FOREST_LIGHT,.3+.7*lit)*(1.+CANOPY_JITTER*(c.y*2.-1.));
 col*=1.-conifer*(1.-CANOPY_CONIFER_DARK);
 col=mix(col,PAL_FOREST_LIGHT*1.1,jungle*CANOPY_JUNGLE_MIX);
 vec2 v=vor(p);
 col=mix(PAL_FOREST_DARK*CANOPY_GAP_DARK,col,smoothstep(0.,CANOPY_GAP,v.y-v.x));
 return vec4(col,cov);
}`;
