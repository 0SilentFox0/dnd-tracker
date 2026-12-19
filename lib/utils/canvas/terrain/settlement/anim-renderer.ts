import { createProgram, createTexture, getGl2, uploadImage } from '@/lib/utils/canvas/terrain/gl';
import { SETTLEMENT_ANIM_FS, SETTLEMENT_WATER_VS } from '@/lib/utils/canvas/terrain/settlement/water-shader';
import { gaussBlur } from '@/lib/utils/terrain/world/blur';
import type { TerrainStyle } from '@/types/terrain';

export interface SettlementAnimRenderer {
    resize(w: number, h: number): void;
    frame(time: number): void;
    setSea(image: TexImageSource): void;
    dispose(): void;
}

export interface SettlementAnimMask {
    rgba: Uint8ClampedArray;
    w: number;
    h: number;
    style: TerrainStyle;
    su: { w: number; h: number };
}

const SIGMA = { near: 14, far: 50 } as const;

export function createSettlementAnimRenderer(canvas: HTMLCanvasElement, mask: SettlementAnimMask): SettlementAnimRenderer | null {
    const gl = getGl2(canvas);

    if (!gl) return null;

    let prog: ReturnType<typeof createProgram>;

    try {
        prog = createProgram(gl, SETTLEMENT_WATER_VS, SETTLEMENT_ANIM_FS);
    } catch (e) {
        console.error('[terrain] settlement anim shader', e);

        return null;
    }

    const { w, h } = mask;

    const n = w * h;

    const hard = new Float32Array(n);

    for (let i = 0; i < n; i++) hard[i] = mask.rgba[i * 4] / 255;

    const k = w / mask.su.w;

    const near = gaussBlur(hard, w, h, SIGMA.near * k);

    const far = gaussBlur(hard, w, h, SIGMA.far * k);

    const m = new Uint8Array(n * 4);

    const f = new Uint8Array(n * 4);

    for (let i = 0; i < n; i++) {
        m[i * 4] = mask.rgba[i * 4];
        m[i * 4 + 1] = Math.round(near[i] * 255);
        m[i * 4 + 2] = Math.round(far[i] * 255);
        m[i * 4 + 3] = 255;
        f[i * 4] = mask.rgba[i * 4 + 1];
        f[i * 4 + 1] = mask.rgba[i * 4 + 2];
        f[i * 4 + 3] = 255;
    }

    const vao = gl.createVertexArray();

    const buffer = gl.createBuffer();

    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    const upload = (t: WebGLTexture, data: Uint8Array) => {
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    };

    const mTex = createTexture(gl);

    const fTex = createTexture(gl);

    const seaTex = createTexture(gl, { repeat: true });

    upload(mTex, m);
    upload(fTex, f);

    gl.bindTexture(gl.TEXTURE_2D, seaTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([110, 160, 170, 255]));

    let size = { w: Math.max(1, canvas.width), h: Math.max(1, canvas.height) };

    return {
        resize(nw, nh) {
            size = { w: Math.max(1, nw), h: Math.max(1, nh) };
            canvas.width = size.w;
            canvas.height = size.h;
        },
        setSea(image) {
            uploadImage(gl, seaTex, image);
        },
        frame(time) {
            gl.viewport(0, 0, size.w, size.h);
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.disable(gl.BLEND);
            gl.useProgram(prog.program);
            gl.bindVertexArray(vao);

            [mTex, fTex, seaTex].forEach((t, i) => {
                gl.activeTexture(gl.TEXTURE0 + i);
                gl.bindTexture(gl.TEXTURE_2D, t);
            });

            gl.uniform1i(prog.uniform('uM'), 0);
            gl.uniform1i(prog.uniform('uF'), 1);
            gl.uniform1i(prog.uniform('uT'), 2);
            gl.activeTexture(gl.TEXTURE0);
            gl.uniform2f(prog.uniform('uOut'), size.w, size.h);
            gl.uniform2f(prog.uniform('uRes'), mask.su.w, mask.su.h);
            gl.uniform1f(prog.uniform('uStyle'), mask.style === 'ink' ? 1 : 0);
            gl.uniform1f(prog.uniform('uTime'), time);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            gl.bindVertexArray(null);
        },
        dispose() {
            for (const t of [mTex, fTex, seaTex]) gl.deleteTexture(t);

            gl.deleteBuffer(buffer);
            gl.deleteVertexArray(vao);
            gl.deleteProgram(prog.program);
            // no loseContext: the layer re-creates the renderer on the same canvas and would get a dead context
        },
    };
}
