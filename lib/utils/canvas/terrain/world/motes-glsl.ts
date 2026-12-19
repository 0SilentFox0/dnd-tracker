// Premultiplied fireflies (necro) and spores (elf) drifting in a ref grid; needs h(), uStyle, uFxPx, uTime and the MOTE_* defines. One point per cell keeps it a single lookup.
export const GLSL_MOTES = `
vec4 motes(vec2 px,float t,float necro,float elf){
 float dens=max(necro,elf);
 if(dens<.03)return vec4(0);
 vec2 g=px/uFxPx/MOTE_CELL;vec2 c=floor(g);
 if(h(c+3.7)>MOTE_PROB*smoothstep(.1,.5,dens))return vec4(0);
 float ph=h(c+9.1)*6.2832;
 vec2 pos=vec2(.3+.4*h(c+1.3),.3+.4*h(c+5.9))+vec2(.14*sin(t*.5+ph),.14*cos(t*.37+ph*1.3)+.1*sin(t*.23+ph*2.));
 float d=length(g-c-pos)*MOTE_CELL;
 float pulse=.5+.5*sin(t*(1.+h(c+2.)*1.5)+ph);
 float a=((1.-smoothstep(MOTE_R*.3,MOTE_R,d))+.3*(1.-smoothstep(0.,MOTE_R*2.2,d)))*pulse*pulse;
 vec3 col=mix(MOTE_ELF,MOTE_NECRO,necro/(necro+elf+1e-3));
 if(uStyle>.5){col=mix(col*.4,MOTE_INK,.6);a*=MOTE_INK_ALPHA;}
 a=clamp(a,0.,1.);
 return vec4(col*a,a);
}`;
