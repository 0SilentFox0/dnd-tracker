export const VERTEX = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
    vUv = aPos * .5 + .5;
    gl_Position = vec4(aPos, 0., 1.);
}`;

// Trail: a low-res mask of where the torch has been; it decays back to fog over time.
export const TRAIL = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uPrev;
uniform vec2 uFrom;
uniform vec2 uTo;
uniform float uAspect;
uniform float uKeep;
uniform float uDrop;
uniform float uGain;
float segment(vec2 p, vec2 a, vec2 b) {
    vec2 pa = p - a, ba = b - a;
    float t = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0., 1.);
    return length(pa - ba * t);
}
void main() {
    vec2 s = vec2(uAspect, 1.);
    float d = segment(vUv * s, uFrom * s, uTo * s);
    float brush = exp(-d * d / .012) * uGain;
    // the subtraction lets the trail reach zero; in 8 bits a pure multiply rounds back up
    o = vec4(clamp(texture(uPrev, vUv).r * uKeep - uDrop + brush, 0., 1.), 0., 0., 1.);
}`;

// Fog is drawn premultiplied over the page's map; rgb must never exceed alpha or the compositor clips it into a hard rim.
export const FOG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uTrail;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uTorch;
uniform float uTorchGain;
uniform float uFade;

// Sine-free hash: sin()-based hashes break into blocks on some Intel GPUs.
float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * .1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x),
               mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
    float v = 0., a = .5;
    mat2 r = mat2(.8, -.6, .6, .8);
    for (int i = 0; i < 5; i++) { v += a * noise(p); p = r * p * 2.02 + 17.3; a *= .5; }
    return v;
}

void main() {
    float aspect = uRes.x / uRes.y;
    vec2 p = vec2(vUv.x * aspect, vUv.y) * 2.1;
    vec2 wind = vec2(uTime * .034, uTime * .011);

    vec2 warp = vec2(fbm(p * .7 + wind), fbm(p * .7 - wind + 5.2));
    float banks = fbm(p + warp * 1.7 + wind * 1.4);
    float wisps = fbm(p * 1.9 - warp + wind * 2.4 + 8.3);
    float body = banks * .7 + wisps * .45;
    float density = smoothstep(.2, .74, body);

    vec2 sp = vec2(vUv.x * aspect, vUv.y);
    vec2 tp = vec2(uTorch.x * aspect, uTorch.y);
    float torch = exp(-dot(sp - tp, sp - tp) / .045) * uTorchGain;
    float clear = smoothstep(0., 1., clamp(texture(uTrail, vUv).r + torch * .9, 0., 1.));

    // cover scales an already-clamped density, so the reveal edge has no kink
    float fog = clamp(density * 1.35 + .34, 0., 1.) * (1. - clear);

    // moonlight from the upper left, dark undersides below
    float shade = fbm(p + warp * 1.7 + wind * 1.4 + vec2(-.06, .07));
    float lightTerm = clamp((body - shade * .85) * 3.2 + .45 + (vUv.y - .5) * .35, 0., 1.);
    vec3 cloud = mix(vec3(.06, .06, .09), vec3(.74, .74, .82), lightTerm * lightTerm);
    cloud *= vec3(.9, .91, 1.);
    cloud += vec3(.6, .4, .16) * torch * .4;

    float alpha = fog * .97;
    vec3 col = cloud * alpha;
    col += (hash(gl_FragCoord.xy + fract(uTime) * 97.) - .5) * .012 * alpha;
    o = vec4(col, alpha) * uFade;
}`;
