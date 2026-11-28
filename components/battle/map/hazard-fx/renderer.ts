import type { MaskSet } from './mask-texture';
import { HAZARD_FS, HAZARD_VS } from './shader';

export interface HazardRenderer {
    setMasks(m: MaskSet, genericColors: [number, number, number][]): void;
    frame(tSec: number, opts: { dm: boolean; grid: [number, number] }): void;
    resize(w: number, h: number): void;
    dispose(): void;
}

const UNIFORMS = ['uA', 'uB', 'uC', 'uGeneric', 'uGrid', 'uT', 'uDm'] as const;

const GENERIC_SLOTS = 4;

export function createHazardRenderer(
    canvas: HTMLCanvasElement
): HazardRenderer | null {
    const gl = canvas.getContext('webgl2', {
        premultipliedAlpha: true,
        alpha: true,
        antialias: false,
    });

    if (!gl) return null;

    const compile = (type: number, source: string) => {
        const shader = gl.createShader(type);

        if (!shader) return null;

        gl.shaderSource(shader, source);
        gl.compileShader(shader);

        return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
    };

    const vs = compile(gl.VERTEX_SHADER, HAZARD_VS);

    const fs = compile(gl.FRAGMENT_SHADER, HAZARD_FS);

    const program = gl.createProgram();

    const abort = () => {
        if (vs) gl.deleteShader(vs);

        if (fs) gl.deleteShader(fs);

        if (program) gl.deleteProgram(program);

        gl.getExtension('WEBGL_lose_context')?.loseContext();

        return null;
    };

    if (!vs || !fs || !program) return abort();

    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return abort();

    gl.useProgram(program);

    const buffer = gl.createBuffer();

    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
        gl.STATIC_DRAW
    );

    const loc = gl.getAttribLocation(program, 'a');

    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const textures = [0, 1, 2].map(() => {
        const tex = gl.createTexture();

        gl.bindTexture(gl.TEXTURE_2D, tex);

        for (const [k, v] of [
            [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
            [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
            [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
            [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        ])
            gl.texParameteri(gl.TEXTURE_2D, k, v);

        return tex;
    });

    const u = Object.fromEntries(
        UNIFORMS.map((n) => [n, gl.getUniformLocation(program, n)])
    ) as Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;

    gl.uniform1i(u.uA, 0);
    gl.uniform1i(u.uB, 1);
    gl.uniform1i(u.uC, 2);

    return {
        setMasks(masks, genericColors) {
            masks.forEach((m, i) => {
                gl.activeTexture(gl.TEXTURE0 + i);
                gl.bindTexture(gl.TEXTURE_2D, textures[i]);
                gl.texImage2D(
                    gl.TEXTURE_2D,
                    0,
                    gl.RGBA,
                    gl.RGBA,
                    gl.UNSIGNED_BYTE,
                    m as TexImageSource
                );
            });

            const flat = new Float32Array(GENERIC_SLOTS * 3);

            for (let i = 0; i < GENERIC_SLOTS; i++)
                flat.set(
                    genericColors[Math.min(i, genericColors.length - 1)] ?? [
                        1, 0.5, 0.1,
                    ],
                    i * 3
                );

            gl.uniform3fv(u.uGeneric, flat);
        },

        frame(tSec, { dm, grid }) {
            gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.uniform2f(u.uGrid, grid[0], grid[1]);
            gl.uniform1f(u.uT, tSec);
            gl.uniform1f(u.uDm, dm ? 1 : 0);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        },

        resize(w, h) {
            if (canvas.width !== w) canvas.width = w;

            if (canvas.height !== h) canvas.height = h;
        },

        dispose() {
            for (const t of textures) gl.deleteTexture(t);

            gl.deleteBuffer(buffer);
            gl.deleteProgram(program);
            gl.deleteShader(vs);
            gl.deleteShader(fs);
            gl.getExtension('WEBGL_lose_context')?.loseContext();
        },
    };
}
