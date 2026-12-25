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

export const loseContext = (gl: WebGL2RenderingContext) => gl.getExtension('WEBGL_lose_context')?.loseContext();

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

export type ProgramSource = readonly [vs: string, fs: string];

/** Programs compiled ahead of `createProgram`. */
const warm = new WeakMap<WebGL2RenderingContext, Map<string, WebGLProgram>>();

const POLL_MS = 16;

function start(gl: WebGL2RenderingContext, sources: ProgramSource): WebGLProgram {
    const program = gl.createProgram();

    sources.forEach((src, i) => {
        const shader = gl.createShader(i === 0 ? gl.VERTEX_SHADER : gl.FRAGMENT_SHADER);

        if (!shader) return;

        gl.shaderSource(shader, src);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
        gl.deleteShader(shader);
    });
    gl.linkProgram(program);

    return program;
}

/** Compiles in the background of the browser; without the extension any question about the result would block, so nothing is done. */
export async function warmPrograms(gl: WebGL2RenderingContext, sources: readonly ProgramSource[]): Promise<void> {
    const ext = gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null;

    if (!ext || gl.isContextLost()) return;

    const made = warm.get(gl) ?? new Map<string, WebGLProgram>();

    warm.set(gl, made);

    const keys = sources.map((source) => {
        const key = source.join('');

        made.set(key, start(gl, source));

        return key;
    });

    // every other question waits for the GPU process; a program that was taken is ready or gone
    const pending = (key: string) => {
        const program = made.get(key);

        return !!program && !gl.getProgramParameter(program, ext.COMPLETION_STATUS_KHR);
    };

    while (!gl.isContextLost() && keys.some(pending)) await new Promise((resolve) => setTimeout(resolve, POLL_MS));
}

function takeWarm(gl: WebGL2RenderingContext, source: ProgramSource): WebGLProgram | null {
    const key = source.join('');

    const program = warm.get(gl)?.get(key);

    if (!program) return null;

    warm.get(gl)?.delete(key);

    if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;

    gl.deleteProgram(program);

    return null;
}

function link(gl: WebGL2RenderingContext, vs: string, fs: string): WebGLProgram {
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

    return program;
}

export function createProgram(gl: WebGL2RenderingContext, vs: string, fs: string): Program {
    // a program that failed in the background is built again for its error
    const program = takeWarm(gl, [vs, fs]) ?? link(gl, vs, fs);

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

/** An empty texture for `patchImage` to fill. */
export function reserveImage(gl: WebGL2RenderingContext, tex: WebGLTexture, { w, h }: { w: number; h: number }): void {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
}

/** Copies the rows `y0` to `y1` of a canvas as large as the texture. */
export function patchRows(
    gl: WebGL2RenderingContext,
    tex: WebGLTexture,
    { canvas, y0, y1 }: { canvas: HTMLCanvasElement; y0: number; y1: number },
    opts: Pick<TextureOptions, 'premultiply'> = {},
): void {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, opts.premultiply ? 1 : 0);
    gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y0);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y0, canvas.width, y1 - y0, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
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
