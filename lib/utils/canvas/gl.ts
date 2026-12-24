export function getGl2(canvas: HTMLCanvasElement, attributes?: WebGLContextAttributes): WebGL2RenderingContext | null {
    try {
        return canvas.getContext('webgl2', {
            alpha: true,
            premultipliedAlpha: true,
            antialias: false,
            preserveDrawingBuffer: false,
            ...attributes,
        });
    } catch {
        return null;
    }
}

function compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
    const shader = gl.createShader(type);

    if (!shader) throw new Error('webgl: createShader failed');

    gl.shaderSource(shader, src);
    gl.compileShader(shader);

    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(shader);

        gl.deleteShader(shader);

        throw new Error(`webgl: shader compile failed: ${log}`);
    }

    return shader;
}

export interface Program {
    program: WebGLProgram;
    uniform(name: string): WebGLUniformLocation | null;
}

export function createProgram(gl: WebGL2RenderingContext, vs: string, fs: string): Program {
    const program = gl.createProgram();

    if (!program) throw new Error('webgl: createProgram failed');

    const v = compile(gl, gl.VERTEX_SHADER, vs);

    const f = compile(gl, gl.FRAGMENT_SHADER, fs);

    gl.attachShader(program, v);
    gl.attachShader(program, f);
    gl.linkProgram(program);
    gl.deleteShader(v);
    gl.deleteShader(f);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(`webgl: program link failed: ${gl.getProgramInfoLog(program)}`);
    }

    const cache = new Map<string, WebGLUniformLocation | null>();

    return {
        program,
        uniform(name) {
            if (!cache.has(name)) cache.set(name, gl.getUniformLocation(program, name));

            return cache.get(name) ?? null;
        },
    };
}

/** One triangle over the whole viewport, for programs with a `p` attribute. */
export function createFullscreenTriangle(gl: WebGL2RenderingContext, program: Program): { vao: WebGLVertexArrayObject; dispose(): void } {
    const vao = gl.createVertexArray();

    gl.bindVertexArray(vao);

    const buf = gl.createBuffer();

    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

    const loc = gl.getAttribLocation(program.program, 'p');

    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    return {
        vao,
        dispose() {
            gl.deleteBuffer(buf);
            gl.deleteVertexArray(vao);
        },
    };
}

export interface TextureOptions {
    repeat?: boolean;
    mipmap?: boolean;
    premultiply?: boolean;
}

export function createTexture(gl: WebGL2RenderingContext, opts: TextureOptions = {}): WebGLTexture {
    const tex = gl.createTexture();

    if (!tex) throw new Error('webgl: createTexture failed');

    const wrap = opts.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;

    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(
        gl.TEXTURE_2D,
        gl.TEXTURE_MIN_FILTER,
        opts.mipmap ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR,
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    return tex;
}

export function uploadImage(
    gl: WebGL2RenderingContext,
    tex: WebGLTexture,
    source: TexImageSource,
    opts: TextureOptions = {},
): void {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, opts.premultiply ? 1 : 0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);

    if (opts.mipmap) gl.generateMipmap(gl.TEXTURE_2D);
}

/** Puts small pictures into a texture made by `uploadImage` with the same options. */
export function patchImage(
    gl: WebGL2RenderingContext,
    tex: WebGLTexture,
    patches: readonly { canvas: HTMLCanvasElement; x: number; y: number }[],
    opts: Pick<TextureOptions, 'mipmap' | 'premultiply'> = {},
): void {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, opts.premultiply ? 1 : 0);

    for (const { canvas, x, y } of patches) gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, gl.RGBA, gl.UNSIGNED_BYTE, canvas);

    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);

    if (opts.mipmap) gl.generateMipmap(gl.TEXTURE_2D);
}

export function bindUnit(gl: WebGL2RenderingContext, unit: number, tex: WebGLTexture): void {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
}
