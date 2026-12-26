import type { AtlasTone } from '@/lib/constants/terrain/atlas';
import type { Program } from '@/lib/utils/canvas/gl';
import { STAMP_FS, STAMP_VS } from '@/lib/utils/canvas/terrain/shaders';
import { STAMP_STRIDE } from '@/lib/utils/canvas/terrain/stamps/instance-row';
import { createToneProgram } from '@/lib/utils/canvas/terrain/stamps/tone-program';

export interface StampProgram {
    readonly vao: WebGLVertexArrayObject;
    prog(): Program;
    setTone(tone: AtlasTone): void;
    upload(data: Float32Array<ArrayBufferLike>): void;
    dispose(): void;
}

// Throws when the inkarnate program fails to compile; a failing tone program leaves the previous one in use.
export function createStampProgram(gl: WebGL2RenderingContext): StampProgram {
    const tones = createToneProgram(gl, STAMP_VS, STAMP_FS);

    let current = tones.get('inkarnate');

    const vao = gl.createVertexArray();

    const cornerBuf = gl.createBuffer();

    const instBuf = gl.createBuffer();

    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, cornerBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);

    const bindAttribs = () => {
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, cornerBuf);

        const cornerLoc = gl.getAttribLocation(current.program, 'corner');

        gl.enableVertexAttribArray(cornerLoc);
        gl.vertexAttribPointer(cornerLoc, 2, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);

        (['iA', 'iB', 'iUv', 'iC'] as const).forEach((name, i) => {
            const loc = gl.getAttribLocation(current.program, name);

            gl.enableVertexAttribArray(loc);
            gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, STAMP_STRIDE * 4, i * 16);
            gl.vertexAttribDivisor(loc, 1);
        });

        gl.bindVertexArray(null);
    };

    bindAttribs();

    return {
        vao,
        prog: () => current,
        setTone(tone) {
            let next: Program;

            try {
                next = tones.get(tone);
            } catch (e) {
                console.error('terrain: stamp tone program failed, keeping the previous one', e);

                return;
            }

            if (next === current) return;

            current = next;
            bindAttribs();
        },
        upload(data) {
            gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
            gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
        },
        dispose() {
            gl.deleteBuffer(cornerBuf);
            gl.deleteBuffer(instBuf);
            gl.deleteVertexArray(vao);
            tones.dispose();
        },
    };
}
