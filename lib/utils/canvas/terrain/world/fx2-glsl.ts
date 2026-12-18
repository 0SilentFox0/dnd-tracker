// Fog (fx2Sample.r), storm (.g), sandstorm (.b) and arcane (.a) passes; the includer defines fx2Sample and GLSL_FX.
export const GLSL_FX2 = `
vec4 fx2pm(vec3 c,float a){return vec4(c*a,a);}
vec4 fx2ov(vec4 o,vec4 u){return o+u*(1.-o.a);}
vec4 fx2Accum(vec2 px,vec2 vUv,float t){
 vec4 acc=vec4(0);vec4 m=fx2Sample(vUv);
 float fg=uAnim*smoothstep(.1,.5,m.r+(fbm(px/130.+vec2(t*.03,t*.012))-.5)*.4);
 if(fg>.001){float bank=fbm(px/210.+vec2(t*.04,-t*.015)+7.);
  acc=fx2ov(fx2pm(vec3(.8,.83,.86),fg*(.18+.37*smoothstep(.25,.8,bank))),acc);}
 float sm=uAnim*smoothstep(.1,.5,m.g+(fbm(px/90.+2.)-.5)*.35);
 if(sm>.001){
  float cl=fbm(px/240.-vec2(t*.05,t*.02));
  acc=fx2ov(fx2pm(vec3(.18,.2,.24),sm*.4*smoothstep(.3,.75,cl)),acc);
  vec2 r=vec2(px.x+px.y*.3,px.y);float cx=floor(r.x/3.);
  float yy=r.y/28.+t*2.2+h(vec2(cx,1.))*10.;float f=fract(yy);
  float drop=step(.7,h(vec2(cx,floor(yy))))*smoothstep(0.,.1,f)*(1.-smoothstep(.1,.4,f));
  float lw=1.-smoothstep(.04,.14,abs(fract(r.x/3.)-.5));
  acc=fx2ov(fx2pm(vec3(.75,.8,.9),sm*drop*lw*.45),acc);
  vec2 cid=floor(px/700.);float per=4.+3.*h(cid+1.);
  float ph=mod(t+h(cid)*20.,per);
  float fl=ph<.25?pow(1.-ph/.25,2.)*(.6+.4*step(.5,sin(ph*60.))):0.;
  float lx=(cid.x+.2+.6*h(cid+3.))*700.+(vn(vec2(px.y/60.,cid.x))-.5)*90.;
  float fork=(1.-smoothstep(0.,2.5,abs(px.x-lx)))*step(px.y,(cid.y+.3+.5*h(cid+5.))*700.);
  acc=fx2ov(fx2pm(vec3(.85,.9,1.),sm*clamp(fl*.25+fl*fork,0.,1.)),acc);}
 float sd=uAnim*smoothstep(.12,.55,m.b+(fbm(px/80.)-.5)*.35);
 if(sd>.001){float v=fbm(vec2(px.x/260.-t*.9,px.y/90.));
  float st=smoothstep(.5,.85,fbm(vec2(px.x/120.-t*2.2,px.y/6.)));
  float gr=step(.86,h(floor(vec2(px.x/2.-t*70.,px.y/2.))));
  acc=fx2ov(fx2pm(vec3(.76,.6,.36),sd*clamp(.25+.35*v+.3*st+.35*gr,0.,1.)*.75),acc);}
 float ar=uAnim*smoothstep(.12,.55,m.a+(fbm(px/70.)-.5)*.35);
 if(ar>.001){float w=px.x/150.+sin(px.y/110.+t*.5)*.9+fbm(vec2(px.x/220.,t*.08))*3.;
  float band=pow(abs(sin(w*2.)),3.);float sh=.6+.4*sin(t*1.3+px.y/45.+px.x/80.);
  vec3 c=mix(vec3(.55,.35,.85),vec3(.25,.8,.75),smoothstep(.2,.8,fbm(px/300.+vec2(t*.04,0.))));
  float a=clamp(ar*(.15+.4*band*sh)*.7,0.,.55);
  vec2 e=(px+vec2(sin(t*.7+px.y*.02)*5.,-t*30.))/18.;vec2 ec=floor(e),ef=fract(e)-.5;
  float mote=ar*(1.-smoothstep(.04,.12,length(ef)))*step(.9,h(ec))*(.5+.5*sin(t*4.+h(ec)*30.));
  acc=fx2ov(fx2pm(vec3(.8,.95,1.),clamp(mote,0.,.6)),fx2ov(fx2pm(c,a),acc));}
 return acc;
}
vec4 fxAll(vec2 px,vec2 vUv,float t){return fx2ov(fxAccum(px,vUv,t),fx2Accum(px,vUv,t));}`;
