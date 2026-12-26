import { bindUnit, createTexture, uploadImage } from '@/lib/utils/canvas/gl';
import { openGlScreen } from '@/lib/utils/canvas/gl-screen';
import { SETTLEMENT_ANIM_FS, SETTLEMENT_WATER_VS } from '@/lib/utils/canvas/terrain/settlement/water/shader';
import { gaussBlur } from '@/lib/utils/terrain/world/blur';
import type { TerrainStyle } from '@/types/maps/terrain';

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
    // the layer opens a screen again on the same canvas, hence `keepContext`
    const screen = openGlScreen(canvas, {
        vertex: SETTLEMENT_WATER_VS,
        fs: SETTLEMENT_ANIM_FS,
        uniforms: ['uOut', 'uRes', 'uStyle', 'uTime'],
        samplers: ['uM', 'uF', 'uT'],
        keepContext: true,
    });

    if (!screen) return null;

    const { gl, u } = screen;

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
            screen.resize(size.w, size.h);
        },
        setSea(image) {
            uploadImage(gl, seaTex, image);
        },
        frame(time) {
            screen.clear();
            [mTex, fTex, seaTex].forEach((t, unit) => bindUnit(gl, unit, t));
            gl.uniform2f(u.uOut, size.w, size.h);
            gl.uniform2f(u.uRes, mask.su.w, mask.su.h);
            gl.uniform1f(u.uStyle, mask.style === 'ink' ? 1 : 0);
            gl.uniform1f(u.uTime, time);
            screen.draw();
        },
        dispose() {
            for (const t of [mTex, fTex, seaTex]) gl.deleteTexture(t);

            screen.dispose();
        },
    };
}
