import { createFullscreenTriangle, createProgram, getGl2 } from './gl';

/** `vUv` starts in the top left corner, like the pictures it reads. */
const SCREEN_VS = `#version 300 es
in vec2 p; out vec2 vUv;
void main(){ vUv = vec2(p.x*.5+.5, .5-p.y*.5); gl_Position = vec4(p,0.,1.); }`;

export interface GlScreen<U extends string> {
    gl: WebGL2RenderingContext;
    u: Record<U, WebGLUniformLocation | null>;
    /** Starts a frame: the whole canvas, transparent. */
    clear(): void;
    draw(): void;
    resize(w: number, h: number): void;
    dispose(): void;
}

interface GlScreenOptions<U extends string> {
    fs: string;
    uniforms: readonly U[];
    /** Each reads the texture unit of its place in the list. */
    samplers?: readonly string[];
    context?: WebGLContextAttributes;
}

const loseContext = (gl: WebGL2RenderingContext) => gl.getExtension('WEBGL_lose_context')?.loseContext();

/** One fragment program over a whole canvas that has nothing else to draw; null when WebGL2 cannot do it. */
export function openGlScreen<U extends string>(
    canvas: HTMLCanvasElement,
    { fs, uniforms, samplers = [], context }: GlScreenOptions<U>
): GlScreen<U> | null {
    const gl = getGl2(canvas, context);

    if (!gl) return null;

    try {
        return screenOf(gl, canvas, { fs, uniforms, samplers });
    } catch {
        loseContext(gl);

        return null;
    }
}

function screenOf<U extends string>(
    gl: WebGL2RenderingContext,
    canvas: HTMLCanvasElement,
    { fs, uniforms, samplers }: Required<Omit<GlScreenOptions<U>, 'context'>>
): GlScreen<U> {
    const { program, uniform } = createProgram(gl, SCREEN_VS, fs);

    gl.useProgram(program);

    const triangle = createFullscreenTriangle(gl, { program, uniform });

    samplers.forEach((name, unit) => gl.uniform1i(uniform(name), unit));

    return {
        gl,
        u: Object.fromEntries(uniforms.map((name) => [name, uniform(name)])) as GlScreen<U>['u'],
        clear() {
            gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT);
        },
        draw: () => gl.drawArrays(gl.TRIANGLES, 0, 3),
        resize(w, h) {
            if (canvas.width !== w) canvas.width = w;

            if (canvas.height !== h) canvas.height = h;
        },
        dispose() {
            // not ours after a loss and a return: the canvas already draws with the next screen
            const ours = gl.isProgram(program);

            triangle.dispose();
            gl.deleteProgram(program);

            if (ours) loseContext(gl);
        },
    };
}
