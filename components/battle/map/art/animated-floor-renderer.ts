import { FLOOR_FS, FLOOR_VS } from './animated-floor-shader';

export interface FloorLayer {
    mask: TexImageSource;
    texture: TexImageSource;
    emission?: TexImageSource;
    speed: number;
    pulse: number;
}

export interface AnimatedFloorRenderer {
    setLayers(layers: FloorLayer[]): void;
    frame(tSec: number, grid: [number, number]): void;
    resize(w: number, h: number): void;
    dispose(): void;
}

const UNIFORMS = ['uMask', 'uTex', 'uEmit', 'uGrid', 'uT', 'uSpeed', 'uPulse', 'uGlow'] as const;

export function createAnimatedFloorRenderer(
    canvas: HTMLCanvasElement
): AnimatedFloorRenderer | null {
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

    const vs = compile(gl.VERTEX_SHADER, FLOOR_VS);

    const fs = compile(gl.FRAGMENT_SHADER, FLOOR_FS);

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
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const u = Object.fromEntries(
        UNIFORMS.map((n) => [n, gl.getUniformLocation(program, n)])
    ) as Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;

    gl.uniform1i(u.uMask, 0);
    gl.uniform1i(u.uTex, 1);
    gl.uniform1i(u.uEmit, 2);

    let uploaded: { textures: WebGLTexture[]; layer: FloorLayer }[] = [];

    const release = () => {
        for (const { textures } of uploaded)
            for (const t of new Set(textures)) gl.deleteTexture(t);

        uploaded = [];
    };

    const upload = (source: TexImageSource, repeat: boolean) => {
        const tex = gl.createTexture();

        gl.bindTexture(gl.TEXTURE_2D, tex);

        const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;

        for (const [k, v] of [
            [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
            [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
            [gl.TEXTURE_WRAP_S, wrap],
            [gl.TEXTURE_WRAP_T, wrap],
        ])
            gl.texParameteri(gl.TEXTURE_2D, k, v);

        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);

        return tex;
    };

    return {
        setLayers(layers) {
            release();

            uploaded = layers.map((layer) => {
                const textures: WebGLTexture[] = [];

                [
                    [layer.mask, false],
                    [layer.texture, true],
                    [layer.emission, true],
                ].forEach(([source, repeat], i) => {
                    gl.activeTexture(gl.TEXTURE0 + i);
                    textures.push(
                        source
                            ? upload(source as TexImageSource, repeat as boolean)
                            : textures[1]
                    );
                });

                return { textures, layer };
            });
        },

        frame(tSec, grid) {
            gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.uniform2f(u.uGrid, grid[0], grid[1]);
            gl.uniform1f(u.uT, tSec);

            for (const { textures, layer } of uploaded) {
                textures.forEach((t, i) => {
                    gl.activeTexture(gl.TEXTURE0 + i);
                    gl.bindTexture(gl.TEXTURE_2D, t);
                });
                gl.uniform1f(u.uSpeed, layer.speed);
                gl.uniform1f(u.uPulse, layer.pulse);
                gl.uniform1f(u.uGlow, layer.emission ? 1 : 0);
                gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            }
        },

        resize(w, h) {
            if (canvas.width !== w) canvas.width = w;

            if (canvas.height !== h) canvas.height = h;
        },

        dispose() {
            release();
            gl.deleteBuffer(buffer);
            gl.deleteProgram(program);
            gl.deleteShader(vs);
            gl.deleteShader(fs);
            gl.getExtension('WEBGL_lose_context')?.loseContext();
        },
    };
}
