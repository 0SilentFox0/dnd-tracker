export const GLSL_SEA_HELPERS = `
float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
vec3 tex2(sampler2D t,vec2 px,float s){vec3 a=texture(t,px/s).rgb;vec3 b=texture(t,mat2(.8,-.6,.6,.8)*px/(s*.53)+.37).rgb;return mix(a,b,.45);}`;

export const GLSL_ATLAS_GRADE = `
vec3 gradeWith(vec3 c,float desat,float warm,float lift){
 float l=lum(c);
 c=mix(vec3(l),c,1.-desat);
 c+=vec3(1.,.8,.45)*warm*smoothstep(.15,.5,l)*(1.-smoothstep(.55,.9,l));
 return c*(1.-lift)+lift;
}
vec3 atlasGrade(vec3 c){return gradeWith(c,GRADE_DESAT,GRADE_WARM,GRADE_LIFT);}
vec3 atlasGradeSea(vec3 c){return gradeWith(c,SEA_GRADE_DESAT,SEA_GRADE_WARM,SEA_GRADE_LIFT);}`;

// One sea look for the world pass and the river layer; needs SEA_HELPERS, waves4 and the uTime/uAnim/tSea uniforms.
export const GLSL_ATLAS_WATER = `
vec3 atlasWater(vec2 px,float w,float wm,float dpx,float land,float shadow,float calm,float icF,float cuF,float lgF){
 float sl=lum(tex2(tSea,px,300.));
 float shallow=pow(smoothstep(.0,.7,w),1.4);
 vec3 water=mix(PAL_SEA_DEEP,PAL_SEA_SHALLOW,shallow);
 water*=mix(1.,.6+.8*sl,GLOW_SEA_TEX);
 float wvA=waves4(wm)*.6*uAnim*calm;
 float gl=smoothstep(.84,.9,fbm(px/7.+vec2(uTime*.4,uTime*.25))*fbm(px/40.-uTime*.05)*1.9);
 water+=gl*.18*uAnim*(1.-land)*smoothstep(.0,.25,w);
 water=mix(water,vec3(.8,.92,.92),wvA);
 water=mix(water,mix(PAL_SNOW,PAL_SEA_SHALLOW,.4),icF*.9);
 water=mix(water,PAL_FOREST_DARK,cuF*.6);
 water=mix(water,PAL_SEA_SHALLOW*1.25,lgF*.7);
 float rp=0.;
 for(int i=0;i<3;i++){float lv=COAST_RIPPLE_LEVELS[i];float d=abs(wm-lv)/max(fwidth(wm),1e-4);
  rp=max(rp,(1.-smoothstep(0.,COAST_RIPPLE_W*uPxScale,d))*pow(COAST_RIPPLE_FADE,float(i)));}
 water=mix(water,WAVE_COLOR,rp*(1.-land));
 water=mix(water,PAL_SNOW,(1.-smoothstep(0.,COAST_FOAM_PX,dpx))*COAST_FOAM);
#if GLOW_ON
 // dpx saturates a few px off the coast, so the reach is read off the wide blur wm (a Gaussian edge, inverted with a logistic fit).
 float wc=clamp(wm,1e-3,1.-1e-3);
 float dg=max(0.,log((1.-wc)/wc)/GLOW_LOGIT_K)*GLOW_SIGMA;
 float gw=pow(1.-smoothstep(0.,GLOW_PX,dg),GLOW_GAMMA)*GLOW_K*(1.-land);
 // the glow is thinned under the moving rings so they stay visible over it
 gw*=1.-.75*clamp(waves4h(wm)*uAnim*calm,0.,1.);
 water=mix(water,PAL_GLOW,gw);
#endif
 return water*(1.-shadow*.3);
}`;

// Needs fbm, uRelief0 (cloud in .g), uSeed and uRes; the bank is baked into the base pass so the player layer cannot double or move it.
export const GLSL_ATLAS_CLOUDS = `
float cloudDen(vec2 uv,vec2 px){
 float t=texture(uRelief0,uv).g;
 return smoothstep(CLOUD_LO,CLOUD_HI,t+(fbm(px/CLOUD_SCALE+uSeed*2.)-.5)*CLOUD_NOISE*smoothstep(0.,.15,t));
}
vec3 atlasClouds(vec3 col,vec2 px,vec2 vUv){
 float d=cloudDen(vUv,px);
 vec2 so=vec2(CLOUD_SHADOW_DX,CLOUD_SHADOW_DY);
 float sd=cloudDen(vUv-so/uRes,px-so);
 col*=1.-CLOUD_SHADOW*sd*(1.-d);
 if(d<=0.)return col;
 vec2 up=vec2(0.,CLOUD_RIM_PX);
 float rim=clamp((d-cloudDen(vUv-up/uRes,px-up))*CLOUD_RIM,0.,1.);
 float low=clamp((cloudDen(vUv+up/uRes,px+up)-d)*CLOUD_RIM,0.,1.);
 vec3 body=mix(PAL_SNOW*1.04,PAL_SNOW*CLOUD_UNDER*vec3(.97,.98,1.),low);
 body=mix(body,vec3(1.),rim*.6);
 return mix(col,body,d*CLOUD_ALPHA);
}`;

// Needs the including shader's noise, tex2/tex2a, ring, lum helpers and uTime/uAnim/tSea/uHeight/uShade/uRelief uniforms.
export const GLSL_ATLAS = `
${GLSL_ATLAS_GRADE}
${GLSL_ATLAS_WATER}
${GLSL_ATLAS_CLOUDS}
vec3 atlasLand(vec2 px,float ht,float dpx,vec4 sd,float f,float n,float snw,float des,float swp,float jun,float sav,float vol,float bad,float ash,float stp,float gmo,float crs,float nec,float cav,float fo){
 float lg=lum(tex2a(0.,px,210.)),ld=lum(tex2a(2.,px,240.)),lw=lum(tex2a(5.,px,200.));
 float dryM=max(max(des,sav),bad),wetM=max(jun,swp);
 float tl=mix(mix(lg,lw,wetM),ld,dryM);
 tl=mix(tl,mix(lg,ld,.3),stp);
 tl=mix(tl,lum(tex2a(10.,px,230.)),nec);
 tl=mix(tl,mix(lum(tex2a(18.,px,200.)),.38,.6),cav);
 vec3 gr=mix(PAL_GRASS,PAL_FOREST_LIGHT,smoothstep(.4,.7,n)*.25);
 gr=mix(gr,mix(PAL_DRY,PAL_GRASS,.3),sav*.88);
 gr=mix(gr,PAL_STEPPE,stp*.85);
 gr=mix(gr,PAL_FOREST_LIGHT,jun*.9);
 gr=mix(gr,mix(PAL_FOREST_DARK,PAL_GRASS,.5),swp*.9);
 gr=mix(gr,mix(PAL_DRY,PAL_BEACH,.5),des*BIOME_MIX_DESERT);
 gr=mix(gr,mix(PAL_DRY,PAL_ROCK,.5),bad*.9);
 gr=mix(gr,PAL_ROCK*.9,ash*.9);
 gr=mix(gr,PAL_ROCK*.85,vol*.9);
#if ENCHANT_ON
 gr=mix(gr,mix(PAL_ENCHANT,PAL_ENCHANT*1.1+.03,smoothstep(.55,1.,gmo)),gmo*.9);
#else
 gr=mix(gr,mix(PAL_FOREST_DARK,PAL_SEA_SHALLOW,.4),gmo*.9);
#endif
 gr=mix(gr,mix(PAL_ROCK,PAL_SNOW,.4),crs*.9);
 gr=mix(gr,PAL_NECRO,nec*.88);
#if NECRO_GLOW_ON
 gr=mix(gr,PAL_NECRO_GLOW,(1.-smoothstep(0.,.045,abs(fbm(px/24.)-.5)))*nec*.5);
#endif
 gr=mix(gr,PAL_CAVE,cav*.9);
 gr=mix(gr,PAL_SNOW,snw*BIOME_MIX_SNOW);
 gr=mix(gr,PAL_FOREST_FLOOR,fo*BIOME_MIX_FOREST_FLOOR);
 gr*=(tl-.35)*2.2*(1.-stp*STEPPE_FLAT)+.97;
 gr*=1.+stp*STEPPE_MOTTLE*(fbm(px/130.+3.)-.5);
 float slope=sd.a;
 float snowLine=SNOW_LINE_HEIGHT-SNOW_LINE_SNOW_SHIFT*snw;
 float aboveLine=smoothstep(snowLine,snowLine+.2,ht);
 float rk=max(smoothstep(.35,.6,slope),smoothstep(.25,.35,ht)*GLOW_COAST_ROCK*(1.-smoothstep(.5,.58,f)));
 rk*=1.-.85*max(snw,aboveLine);
 float rl=lum(tex2a(17.,px,200.));
 gr=mix(gr,PAL_ROCK*(.75+.6*rl),rk);
 float snow=aboveLine*(1.-smoothstep(.55,.9,slope))*.85;
 gr=mix(gr,PAL_SNOW,snow);
 gr=mix(gr,PAL_SNOW*1.06,snw*.8);
 gr=mix(gr,PAL_BEACH,(1.-smoothstep(COAST_BEACH_PX-COAST_BEACH_SOFT,COAST_BEACH_PX+COAST_BEACH_SOFT,dpx))*(1.-rk)*(1.-snw));
 float sandM=0.;
#if SAND_ON
 sandM=des*(1.-snw)*(1.-rk);
 if(sandM>.01){
  vec2 wd=vec2(cos(SAND_WIND),sin(SAND_WIND));
  vec2 wv=vec2(-wd.y,wd.x);
  float wob=fbm(px/90.+uSeed)*2.4;
  vec2 lo=normalize(ATLAS_LIGHT.xy)*SAND_DUNE_W*.2;
  vec2 q0=vec2(dot(px,wd)/SAND_DUNE_W+wob,dot(px,wv)/SAND_DUNE_L);
  vec2 q1=vec2(dot(px+lo,wd)/SAND_DUNE_W+wob,dot(px+lo,wv)/SAND_DUNE_L);
  float r0=1.-abs(2.*fbm(q0)-1.);
  float r1=1.-abs(2.*fbm(q1)-1.);
  float lit=clamp(.5+(r0-r1)*SAND_DUNE_LIT,0.,1.);
  float hh=smoothstep(0.,.4,ht);
  float tn=clamp(.35+hh*.55+(r0-.5)*SAND_DUNE+(fbm(px/70.+uSeed*.7)-.5)*SAND_MOTTLE,0.,1.);
  gr*=mix(vec3(1.),mix(PAL_SAND_LOW,PAL_SAND_HIGH,tn),sandM);
  gr*=1.+(lit-.5)*SAND_DUNE_SHADE*sandM;
 }
#endif
 float occ=clamp(.5-sd.b,0.,.5)*2.;
 float lam=clamp(.5+(sd.r-.5)*(1.+SAND_SHADE*sandM+STEPPE_SHADE*stp),0.,1.);
 gr*=mix(SHADE_LO,SHADE_HI,lam)*(1.-SHADE_CAST*(1.-sd.g))*(1.-SHADE_CAVITY*occ);
 return gr;
}
vec3 atlasColor(vec2 px,vec2 vUv,float land,float w,float wm,float dpx,float f,float shadow,float calm,float n,float snw,float des,float swp,float jun,float sav,float vol,float bad,float ash,float stp,float gmo,float crs,float nec,float cav,float fo,float icF,float cuF,float lgF){
 vec4 sd=vec4(.67,1.,.5,0.);
 float ht=.12;
 if(uRelief>.5){
  sd=texture(uShade,vUv);
  vec2 bt=SHADOW_BLUR_RADIUS/vec2(textureSize(uShade,0));
  sd.g=(sd.g+texture(uShade,vUv+vec2(bt.x,0.)).g+texture(uShade,vUv-vec2(bt.x,0.)).g+texture(uShade,vUv+vec2(0.,bt.y)).g+texture(uShade,vUv-vec2(0.,bt.y)).g)*.2;
  vec4 t=floor(texture(uHeight,vUv)*255.+.5);
  ht=(t.r*256.+t.g)/65535.*2.;
 }
 vec3 col=mix(atlasWater(px,w,wm,dpx,land,shadow,calm,icF,cuF,lgF),atlasLand(px,ht,dpx,sd,f,n,snw,des,swp,jun,sav,vol,bad,ash,stp,gmo,crs,nec,cav,fo),land);
 col=mix(col,PAL_COAST_INK,COAST_INK*(1.-smoothstep(0.,COAST_INK_PX,dpx)));
 col*=1.-SHADE_EDGE*land*(1.-smoothstep(.5,3.,dpx));
 col*=1.-mix(.15,SHADE_VIGNETTE,land)*smoothstep(.3,.8,length(vUv-.5));
 col=mix(col,PAL_SNOW,GRADE_HAZE*smoothstep(.9,1.5,ht)*land);
 col=atlasClouds(col,px,vUv);
 return mix(atlasGradeSea(col),atlasGrade(col),land);
}`;
