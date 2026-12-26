// Premultiplied fireflies (necro) and spores (elf): two layers of tiny motes with hashed phase, speed, flicker and life, drifting on value noise; needs h(), vn(), uStyle, uFxPx, uTime and the MOTE_* defines.
export const GLSL_MOTES = `
vec4 mote1(vec2 px,float t,float dens,float li){
 float cs=MOTE_CELL*(.62+.3*li);
 vec2 g=px/uFxPx/cs+vec2(li*7.3,li*3.1);vec2 c=floor(g);
 float sd=h(c+li*13.7);
 float life=6.+h(c+2.9)*14.;
 float tl=t/life+sd*life;
 float on=step(h(c+floor(tl)*.37+3.7),MOTE_PROB*.62*smoothstep(.1,.5,dens));
 float fade=smoothstep(0.,.15,fract(tl))*(1.-smoothstep(.75,1.,fract(tl)));
 vec2 ph=vec2(h(c+9.1),h(c+4.3))*6.2832;
 float sp=.3+h(c+8.8)*.9;
 vec2 np=vec2(vn(c*.9+vec2(t*.05*sp,0.)),vn(c*.9+17.+vec2(0.,t*.05*sp)))-.5;
 vec2 pos=vec2(.5)+np*1.4+.16*vec2(sin(t*sp*.6+ph.x),cos(t*sp*.5+ph.y));
 pos=clamp(pos,.12,.88);
 float d=length(g-c-pos)*cs;
 float fl=.5+.5*sin(t*(1.+h(c+2.)*3.5)+ph.x);
 float pulse=fl*fl*(.55+.45*sin(t*(.3+h(c+6.)*.8)+ph.y));
 float r=MOTE_R*(.34+.22*h(c+1.7));
 float a=((1.-smoothstep(r*.3,r,d))+.3*(1.-smoothstep(0.,r*2.4,d)))*pulse*on*fade;
 return vec4(a);
}
vec4 motes(vec2 px,float t,float necro,float elf){
 t*=.65;
 float dens=max(necro,elf);
 if(dens<.03)return vec4(0);
 float a=mote1(px,t,dens,0.).x+mote1(px,t*1.13,dens,1.).x;
 vec3 col=mix(MOTE_ELF,MOTE_NECRO,necro/(necro+elf+1e-3));
 if(uStyle>.5){col=mix(col*.4,MOTE_INK,.6);a*=MOTE_INK_ALPHA;}
 a=clamp(a,0.,1.);
 return vec4(col*a,a);
}`;
