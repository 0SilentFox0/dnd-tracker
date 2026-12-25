export const FLOOR_FS = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform sampler2D uMask; uniform sampler2D uTex; uniform sampler2D uEmit;
uniform vec2 uGrid; uniform float uT; uniform float uSpeed; uniform float uPulse; uniform float uGlow;
uniform vec4 uWash; uniform float uRepeat; uniform float uRipple;
void main(){
  float m = texture(uMask, vUv).a;
  if (m <= 0.) { o = vec4(0.); return; }
  // two currents, in cells
  vec2 ca = vUv * uGrid + vec2(1., .4) * uT * uSpeed * 2.;
  vec2 cb = vUv * uGrid * 1.31 + vec2(-.6, .9) * uT * uSpeed * 2.;
  vec2 pa = ca * uRepeat, pb = cb * uRepeat + .37;
  vec3 base = mix(texture(uTex, pa).rgb, texture(uTex, pb).rgb, .5);
  base = mix(base, uWash.rgb, uWash.a);
  base += (texture(uTex, ca * .5).rgb - texture(uTex, cb * .5).rgb) * uRipple;
  vec3 glow = mix(texture(uEmit, pa).rgb, texture(uEmit, pb).rgb, .5);
  float pulse = 1. + uPulse * sin(uT * 1.7 + dot(glow, vec3(.33)) * 5.);
  vec3 c = base * (1. - .2 * uGlow) + glow * pulse * .6 * uGlow;
  o = vec4(c * m, m);
}`;
