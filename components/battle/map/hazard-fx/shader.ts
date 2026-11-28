export const HAZARD_VS = `#version 300 es
in vec2 a; out vec2 vUv;
void main(){ vUv = vec2(a.x*.5+.5, .5-a.y*.5); gl_Position = vec4(a,0.,1.); }`;

export const HAZARD_FS = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform sampler2D uA; uniform sampler2D uB; uniform sampler2D uC;
uniform vec3 uGeneric[4];
uniform vec2 uGrid; uniform float uT; uniform float uDm;
float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x), u.y); }
float fbm(vec2 p){ float v=0., a=.5; mat2 m=mat2(1.6,1.2,-1.2,1.6); for(int i=0;i<5;i++){ v+=a*noise(p); p=m*p; a*=.5; } return v; }
vec2 vor(vec2 p){ vec2 i=floor(p), f=fract(p); float d1=8., d2=8.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 o2=vec2(hash(i+g),hash(i+g+17.3));
    o2 = .5+.4*sin(uT*.15+6.28*o2); float d=length(g+o2-f); if(d<d1){d2=d1;d1=d;} else if(d<d2) d2=d; }
  return vec2(d1,d2); }
vec4 over(vec4 top, vec4 bot){ return top + bot*(1.-top.a); }
float bubbles(vec2 p, float speed, float density){
  vec2 g = p*4.; vec2 i = floor(g); float h = hash(i);
  vec2 c = vec2(hash(i+1.7), hash(i+9.2))*.6+.2;
  float ph = fract(uT*speed + h); float r = ph*.34; float d = length(fract(g)-c);
  return step(1.-density, h) * smoothstep(.05,.0,abs(d-r)) * (1.-ph) + step(1.-density,h)*smoothstep(.04,.0,d-r*.9)*(1.-ph)*.25;
}
vec4 fire(vec2 p, vec2 uv){
  float c0 = texture(uA, uv).r;
  float c1 = texture(uA, uv + vec2(0., .3/uGrid.y)).r;
  float c2 = texture(uA, uv + vec2(0., .6/uGrid.y)).r;
  float c3 = texture(uA, uv + vec2(0., .9/uGrid.y)).r;
  float fuel = max(c0, max(c1*.85, max(c2*.6, c3*.35)));
  if (fuel < .01) return vec4(0.);
  vec2 q = vec2(p.x*2.1, p.y*1.25);
  float n1 = fbm(q*1.4 + vec2(0., uT*1.9));
  float n2 = fbm(q*2.6 + vec2(n1*1.7, uT*3.2));
  float heat = fuel*1.45 - (1.-n2)*1.25 + .05;
  heat = clamp(heat, 0., 1.);
  float core = clamp(c0*(.55 + .45*fbm(p*3. + vec2(0., uT*2.5))) - .25, 0., 1.);
  heat = max(heat, core*.9);
  vec3 col = vec3(1.0,.28,.04)*heat*1.7 + vec3(1.,.62,.18)*pow(heat,2.2)*1.6 + vec3(1.,.95,.8)*pow(heat,5.)*1.4;
  float a = smoothstep(0.02,.4,heat);
  float soot = c0*(1.-heat)*.55;
  vec4 r = vec4(col, a);
  r = over(r, vec4(vec3(.08,.02,.0)*soot, soot));
  float glow = c0*(.35+.2*sin(uT*7.+p.x*2.3)*noise(p*2.+uT));
  r.rgb += vec3(.6,.12,.0)*glow*.6; r.a = max(r.a, glow*.35);
  vec2 eg = p*vec2(5.,4.) + vec2(sin(uT+p.y)*.3, uT*1.4);
  vec2 ei = floor(eg); float h = hash(ei);
  vec2 ef = fract(eg) - vec2(hash(ei+3.1), hash(ei+7.7));
  float spark = step(.86,h) * smoothstep(.07,.0,length(ef)) * fuel * (.6+.4*sin(uT*12.+h*40.));
  r.rgb += vec3(1.,.7,.3)*spark*2.; r.a = max(r.a, spark);
  return r;
}
vec4 poison(vec2 p, vec2 uv){
  float c = texture(uA, uv).g; if (c < .01) return vec4(0.);
  vec2 w = vec2(fbm(p*1.1 + uT*.12), fbm(p*1.1 - uT*.1 + 5.2));
  float f = fbm(p*1.5 + w*2.2 + vec2(uT*.08, -uT*.15));
  float g = fbm(p*3.2 - w + uT*.2);
  float edge = smoothstep(.15,.6, c + (f-.5)*.8);
  float dens = edge * (.45 + .55*smoothstep(.15,.75,f*1.15));
  vec3 col = mix(vec3(.16,.34,.05), vec3(.62,.92,.24), smoothstep(.3,.9,f));
  col = mix(col, vec3(.42,.2,.48), smoothstep(.55,.85,g)*.5);
  col += vec3(.7,1.,.35)*pow(smoothstep(.55,1.,f),3.)*.7;
  float b = bubbles(p + vec2(0., uT*.05), .35, .35) * edge;
  float a = clamp(dens*.9 + b*.8, 0., .93);
  return vec4(col*a + vec3(.75,1.,.45)*b*.6, a);
}
vec4 acid(vec2 p, vec2 uv){
  float c = texture(uA, uv).b; if (c < .01) return vec4(0.);
  float n = fbm(p*1.8 + vec2(uT*.15, uT*.08));
  float edge = smoothstep(.4,.62, c + (n-.5)*.4);
  float k = (fbm(p*3.5 + uT*.35) + fbm(p*3.5 - uT*.3 + 3.)) * 5.5;
  float caust = pow(1.-abs(sin(k)), 7.);
  vec3 col = mix(vec3(.22,.38,.0), vec3(.66,.86,.05), n) + vec3(.9,1.,.5)*caust*.5;
  float rim = smoothstep(.36,.46,c) - smoothstep(.46,.62,c);
  col += vec3(.95,1.,.6)*rim*.55;
  float b = bubbles(p, .6, .45) * edge;
  col += vec3(1.,1.,.7)*b*.8;
  float a = edge*.9;
  float fume = smoothstep(.5,.9, fbm(p*1.5 + vec2(0., uT*.6))) * edge * .35;
  return over(vec4(vec3(.75,.95,.3)*fume, fume), vec4(col*a, a));
}
vec4 cold(vec2 p, vec2 uv){
  float c = texture(uB, uv).r; if (c < .01) return vec4(0.);
  float n = fbm(p*2.2);
  float edge = smoothstep(.38,.6, c + (n-.5)*.45);
  vec2 v = vor(p*2.6);
  float crack = 1.-smoothstep(.0,.06, v.y-v.x);
  vec3 col = mix(vec3(.55,.74,.88), vec3(.9,.97,1.), n);
  col = mix(col, vec3(.25,.45,.62), crack*.7);
  float glint = pow(max(0., sin(uT*2.5 + hash(floor(p*7.))*40.)), 30.) * step(.7, hash(floor(p*7.)+2.));
  col += vec3(1.)*glint;
  float mist = smoothstep(.45,.9, fbm(p*1.3 + vec2(uT*.2, 0.))) * .5;
  float a = edge*.82;
  return over(vec4(vec3(.85,.95,1.)*mist*edge, mist*edge), vec4(col*a, a));
}
vec4 lightning(vec2 p, vec2 uv){
  float c = texture(uB, uv).g; if (c < .01) return vec4(0.);
  float edge = smoothstep(.35,.6, c + (fbm(p*2.)-.5)*.4);
  float st = floor(uT*11.);
  float on = step(.35, hash(vec2(st, 3.1)));
  float acc = 0.;
  for (int i=0;i<2;i++){
    float fi = float(i);
    float f = fbm(vec2(p.x*1.4 + st*3.7 + fi*9., p.y*3.5 + fi*4.));
    float line = abs(f - .5 - .08*sin(p.x*3.+fi));
    acc += smoothstep(.022,.0,line) * on + smoothstep(.12,.0,line)*.25*on;
  }
  vec3 base = vec3(.18,.12,.35) * (.6 + .4*fbm(p*2. + uT*.5));
  float a = edge*(.45 + acc*.6);
  vec3 col = base*edge*.6 + vec3(.85,.8,1.)*acc*edge;
  return vec4(col, clamp(a,0.,1.));
}
vec4 necrotic(vec2 p, vec2 uv){
  float c = texture(uB, uv).b; if (c < .01) return vec4(0.);
  float c1 = texture(uB, uv + vec2(0., .4/uGrid.y)).b;
  float fuel = max(c, c1*.6);
  vec2 w = vec2(fbm(p*1.4 + vec2(0., uT*.35)), fbm(p*1.4 + 7.));
  float f = fbm(p*1.8 + w*1.6 + vec2(0., uT*.45));
  float dens = smoothstep(.25,.8, fuel*1.1 + (f-.55)*1.2);
  vec3 col = mix(vec3(.04,.01,.06), vec3(.42,.18,.58), pow(f,2.2)*1.6);
  col += vec3(.55,.95,.6)*pow(smoothstep(.72,.95,f),4.)*c*.5;
  float a = dens*.88;
  return vec4(col*a, a);
}
vec4 generic(vec2 p, vec2 uv){
  vec3 c = texture(uC, uv).rgb;
  float cov = max(c.r, max(c.g, c.b)); if (cov < .01) return vec4(0.);
  vec2 w = vec2(fbm(p*1.3 + vec2(0., uT*.3)), fbm(p*1.3 + 4.1 - uT*.2));
  float f = fbm(p*1.9 + w*1.8 + vec2(uT*.25, -uT*.3));
  vec4 r = vec4(0.);
  for (int i=0;i<3;i++){
    float ci = c[i]; if (ci < .01) continue;
    vec3 tint = uGeneric[i];
    float edge = smoothstep(.3,.62, ci + (f-.5)*.55);
    float swirl = pow(1.-abs(sin(f*9. + uT*1.2 + float(i))), 6.);
    vec3 col = mix(tint*.35, tint, smoothstep(.2,.9,f)) + mix(tint, vec3(1.), .5)*swirl*.45;
    float rim = smoothstep(.34,.46,ci) - smoothstep(.46,.64,ci);
    col += mix(tint, vec3(1.), .6)*rim*.5;
    vec2 sg = p*vec2(4.,4.) + vec2(sin(uT*.8+p.y)*.3, uT*.9);
    vec2 si = floor(sg); float h = hash(si+float(i)*5.3);
    float spark = step(.88,h) * smoothstep(.08,.0,length(fract(sg)-vec2(hash(si+3.1),hash(si+7.7)))) * (.6+.4*sin(uT*9.+h*40.));
    col += vec3(1.)*spark*.8;
    float a = clamp(edge*.82 + spark*.6, 0., .93);
    r = over(vec4(col*a, a), r);
  }
  return r;
}
void main(){
  vec2 uv = vUv; vec2 p = uv*uGrid;
  vec4 r = vec4(0.);
  r = over(acid(p,uv), r);
  r = over(cold(p,uv), r);
  r = over(necrotic(p,uv), r);
  r = over(poison(p,uv), r);
  r = over(lightning(p,uv), r);
  r = over(generic(p,uv), r);
  r = over(fire(p,uv), r);
  if (uDm > .5) {
    vec3 a = texture(uA, uv).rgb, b = texture(uB, uv).rgb, g = texture(uC, uv).rgb;
    float cov = max(max(max(a.r,a.g), max(a.b, max(b.r, max(b.g,b.b)))), max(g.r, max(g.g, g.b)));
    float d = abs(cov-.5)/max(fwidth(cov), 1e-4);
    float line = 1.-smoothstep(.6,1.6,d);
    float dash = step(.45, fract((p.x+p.y)*2.5 - uT*.4));
    float l = line*dash*.85;
    r = over(vec4(vec3(.92,.78,.38)*l, l), r);
  }
  o = r;
}`;
