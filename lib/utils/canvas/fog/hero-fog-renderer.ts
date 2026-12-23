import { FOG, TRAIL, VERTEX } from './hero-fog-shaders';

const TRAIL_SIZE = { w: 512, h: 320 };

const TRAIL_SECONDS = 0.65;

const BRUSH_PER_SECOND = 2.2;

/** Positions are 0..1 of the canvas, y up. */
export interface HeroFogFrame {
    seconds: number;
    dt: number;
    /** Where the torch was a frame ago. */
    from: { x: number; y: number };
    torch: { x: number; y: number };
    gain: number;
    fade: number;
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

/** Draws the fog with the trail the torch burns in it; null when a program or a target cannot be made. */
export function createHeroFogRenderer(gl: WebGL2RenderingContext, canvas: HTMLCanvasElement): ((frame: HeroFogFrame) => void) | null {
    const trailProg = program(gl, TRAIL);

    const fogProg = program(gl, FOG);

    const half = !!gl.getExtension('EXT_color_buffer_float');

    const first = target(gl, half);

    const second = target(gl, half);

    if (!trailProg || !fogProg || !first || !second) return null;

    let read: Target = first;

    let write: Target = second;

    const tu = uniforms(gl, trailProg, ['uPrev', 'uFrom', 'uTo', 'uAspect', 'uKeep', 'uDrop', 'uGain'] as const);

    const fu = uniforms(gl, fogProg, ['uTrail', 'uRes', 'uTime', 'uTorch', 'uTorchGain', 'uFade'] as const);

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const burnTrail = ({ dt, from, torch, gain }: HeroFogFrame) => {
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
    };

    return (frame) => {
        burnTrail(frame);
        gl.useProgram(fogProg);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.bindTexture(gl.TEXTURE_2D, read.tex);
        gl.uniform1i(fu.uTrail, 0);
        gl.uniform2f(fu.uRes, canvas.width, canvas.height);
        gl.uniform1f(fu.uTime, frame.seconds);
        gl.uniform2f(fu.uTorch, frame.torch.x, frame.torch.y);
        gl.uniform1f(fu.uTorchGain, frame.gain);
        gl.uniform1f(fu.uFade, frame.fade);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
}
