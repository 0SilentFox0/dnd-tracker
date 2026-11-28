import { subscribe } from '@/lib/utils/canvas/ticker';

const VERTEX = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
    vUv = aPos * .5 + .5;
    gl_Position = vec4(aPos, 0., 1.);
}`;

// Trail: a low-res mask of where the torch has been; it decays back to fog over time.
const TRAIL = `#version 300 es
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
const FOG = `#version 300 es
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

const TRAIL_SIZE = { w: 512, h: 320 };

const MAX_PIXELS = 1_800_000;

const PIXEL_SCALE = 0.75;

const TRAIL_SECONDS = 0.65;

const BRUSH_PER_SECOND = 2.2;

// After this long without a pointer the torch wanders on its own, dimmer.
const IDLE_MS = 2600;

const FADE_SECONDS = 1.8;

const STILL_TIME = 12;

const FPS = 60;

export interface HeroFogOptions {
    live: boolean;
    pointer: boolean;
}

interface Target {
    tex: WebGLTexture;
    fb: WebGLFramebuffer;
}

function compile(gl: WebGL2RenderingContext, type: number, source: string) {
    const shader = gl.createShader(type);

    if (!shader) return null;

    gl.shaderSource(shader, source);
    gl.compileShader(shader);

    if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;

    console.warn('hero fog', gl.getShaderInfoLog(shader));

    return null;
}

function program(gl: WebGL2RenderingContext, fragment: string) {
    const vs = compile(gl, gl.VERTEX_SHADER, VERTEX);

    const fs = compile(gl, gl.FRAGMENT_SHADER, fragment);

    const prog = gl.createProgram();

    if (!vs || !fs || !prog) return null;

    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.bindAttribLocation(prog, 0, 'aPos');
    gl.linkProgram(prog);

    return gl.getProgramParameter(prog, gl.LINK_STATUS) ? prog : null;
}

// 8-bit trails decay in visible steps and leave a hard rim, so prefer half floats where they can be rendered to
function target(gl: WebGL2RenderingContext, half: boolean): Target | null {
    const tex = gl.createTexture();

    const fb = gl.createFramebuffer();

    if (!tex || !fb) return null;

    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        half ? gl.RGBA16F : gl.RGBA,
        TRAIL_SIZE.w,
        TRAIL_SIZE.h,
        0,
        gl.RGBA,
        half ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE,
        null
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        gl.TEXTURE_2D,
        tex,
        0
    );

    return { tex, fb };
}

function uniforms<K extends string>(
    gl: WebGL2RenderingContext,
    prog: WebGLProgram,
    names: readonly K[]
) {
    return Object.fromEntries(
        names.map((n) => [n, gl.getUniformLocation(prog, n)])
    ) as Record<K, WebGLUniformLocation | null>;
}

/** Starts the hero fog on `canvas`; returns a cleanup, or null when WebGL2 is unavailable. */
export function startHeroFog(
    canvas: HTMLCanvasElement,
    { live, pointer }: HeroFogOptions
): (() => void) | null {
    const gl = canvas.getContext('webgl2', {
        antialias: false,
        alpha: true,
        premultipliedAlpha: true,
    });

    if (!gl) return null;

    const trailProg = program(gl, TRAIL);

    const fogProg = program(gl, FOG);

    const half = !!gl.getExtension('EXT_color_buffer_float');

    const first = target(gl, half);

    const second = target(gl, half);

    if (!trailProg || !fogProg || !first || !second) return null;

    let read: Target = first;

    let write: Target = second;

    const tu = uniforms(gl, trailProg, [
        'uPrev',
        'uFrom',
        'uTo',
        'uAspect',
        'uKeep',
        'uDrop',
        'uGain',
    ] as const);

    const fu = uniforms(gl, fogProg, [
        'uTrail',
        'uRes',
        'uTime',
        'uTorch',
        'uTorchGain',
        'uFade',
    ] as const);

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
        gl.STATIC_DRAW
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    let rect = canvas.getBoundingClientRect();

    const resize = () => {
        rect = canvas.getBoundingClientRect();

        const scale = Math.min(
            PIXEL_SCALE * Math.min(window.devicePixelRatio || 1, 2),
            Math.sqrt(MAX_PIXELS / Math.max(1, rect.width * rect.height))
        );

        canvas.width = Math.max(1, Math.round(rect.width * scale));
        canvas.height = Math.max(1, Math.round(rect.height * scale));
    };

    resize();

    const aim = { x: 0.62, y: 0.5 };

    const torch = { ...aim };

    let lastPointer = -Infinity;

    let fade = live ? 0 : 1;

    let ready = false;

    const draw = (seconds: number, dt: number, idle: boolean) => {
        const gain = idle ? 0.55 : 1;

        const from = { ...torch };

        const follow = 1 - Math.exp(-dt * (idle ? 1.8 : 11));

        torch.x += (aim.x - torch.x) * follow;
        torch.y += (aim.y - torch.y) * follow;

        gl.useProgram(trailProg);
        gl.bindFramebuffer(gl.FRAMEBUFFER, write.fb);
        gl.viewport(0, 0, TRAIL_SIZE.w, TRAIL_SIZE.h);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, read.tex);
        gl.uniform1i(tu.uPrev, 0);
        gl.uniform2f(tu.uFrom, from.x, from.y);
        gl.uniform2f(tu.uTo, torch.x, torch.y);
        gl.uniform1f(tu.uAspect, canvas.width / canvas.height);
        gl.uniform1f(tu.uKeep, Math.exp(-dt / TRAIL_SECONDS));
        gl.uniform1f(tu.uDrop, half ? dt * 0.08 : Math.max(1.5 / 255, dt * 0.25));
        gl.uniform1f(tu.uGain, BRUSH_PER_SECOND * dt * gain);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        [read, write] = [write, read];

        gl.useProgram(fogProg);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.bindTexture(gl.TEXTURE_2D, read.tex);
        gl.uniform1i(fu.uTrail, 0);
        gl.uniform2f(fu.uRes, canvas.width, canvas.height);
        gl.uniform1f(fu.uTime, seconds);
        gl.uniform2f(fu.uTorch, torch.x, torch.y);
        gl.uniform1f(fu.uTorchGain, gain);
        gl.uniform1f(fu.uFade, fade);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        if (!ready) {
            canvas.dataset.ready = '';
            ready = true;
        }
    };

    if (!live) {
        draw(STILL_TIME, 0, true);

        return () => {};
    }

    const start = performance.now();

    const tick = (now: number, dt: number) => {
        const seconds = (now - start) / 1000;

        const idle = now - lastPointer > IDLE_MS;

        if (idle) {
            aim.x = 0.62 + 0.22 * Math.sin(seconds * 0.21);
            aim.y = 0.5 + 0.2 * Math.sin(seconds * 0.33 + 1.2);
        }

        fade = Math.min(1, fade + dt / FADE_SECONDS);
        draw(seconds, Math.min(dt, 0.1), idle);
    };

    let unsubscribe: (() => void) | null = null;

    let onScreen = true;

    const sync = () => {
        if (onScreen && !document.hidden) {
            unsubscribe ??= subscribe(tick, { fps: FPS });

            return;
        }

        unsubscribe?.();
        unsubscribe = null;
    };

    const observer =
        typeof IntersectionObserver === 'undefined'
            ? null
            : new IntersectionObserver((entries) => {
                  onScreen =
                      entries[entries.length - 1]?.isIntersecting ?? true;
                  sync();
              });

    const onMove = (e: PointerEvent) => {
        const x = (e.clientX - rect.left) / rect.width;

        const y = (e.clientY - rect.top) / rect.height;

        if (x < 0 || y < 0 || x > 1 || y > 1) return;

        aim.x = x;
        aim.y = 1 - y;
        lastPointer = performance.now();
    };

    const measure = () => {
        rect = canvas.getBoundingClientRect();
    };

    observer?.observe(canvas);
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('scroll', measure, { passive: true });

    if (pointer)
        window.addEventListener('pointermove', onMove, { passive: true });

    sync();

    return () => {
        unsubscribe?.();
        observer?.disconnect();
        document.removeEventListener('visibilitychange', sync);
        window.removeEventListener('resize', resize);
        window.removeEventListener('scroll', measure);
        window.removeEventListener('pointermove', onMove);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
}
