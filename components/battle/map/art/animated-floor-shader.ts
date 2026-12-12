export const FLOOR_VS = `#version 300 es
in vec2 a; out vec2 vUv;
void main(){ vUv = vec2(a.x*.5+.5, .5-a.y*.5); gl_Position = vec4(a,0.,1.); }`;

export const FLOOR_FS = `#version 300 es
precision mediump float;
in vec2 vUv; out vec4 o;
uniform sampler2D uMask; uniform sampler2D uTex; uniform sampler2D uEmit;
uniform vec2 uGrid; uniform float uT; uniform float uSpeed; uniform float uPulse; uniform float uGlow;
const float REPEAT = .5;
void main(){
  float m = texture(uMask, vUv).a;
  if (m <= 0.) { o = vec4(0.); return; }
  vec2 p = vUv * uGrid * REPEAT;
  vec2 pa = p + vec2(1., .4) * uT * uSpeed;
  vec2 pb = p * 1.31 + vec2(-.6, .9) * uT * uSpeed + .37;
  vec3 base = mix(texture(uTex, pa).rgb, texture(uTex, pb).rgb, .5);
  vec3 glow = mix(texture(uEmit, pa).rgb, texture(uEmit, pb).rgb, .5);
  float pulse = 1. + uPulse * sin(uT * 1.7 + dot(glow, vec3(.33)) * 5.);
  vec3 c = base * (1. - .2 * uGlow) + glow * pulse * .6 * uGlow;
  o = vec4(c * m, m);
}`;
