import { SETTLEMENT_TEXTURES } from '@/lib/constants/terrain/settlement';
import { bindUnit, createTexture, type Program, uploadImage } from '@/lib/utils/canvas/terrain/gl';
import { setFrameUniforms, type SettlementFrame } from '@/lib/utils/canvas/terrain/settlement/frame';
import type { StyleKey } from '@/lib/utils/canvas/terrain/settlement/style';
import { hasWater, waterField } from '@/lib/utils/canvas/terrain/settlement/water-tex';
import type { Settlement } from '@/types/terrain';

const UNIT = { m: 0, f: 1, t: 2 } as const;

export interface PaintedWater {
    mask: Uint8Array;
    w: number;
    h: number;
}

export interface WaterLayer {
    /** The rivers, the coast or the ponds changed. */
    invalidate(): void;
    invalidateSea(): void;
    /** Water painted with ground materials, on top of the water of the settlement. */
    setPainted(water: PaintedWater | undefined): void;
    update(s: Settlement, images: Map<string, CanvasImageSource>): void;
    draw(frame: SettlementFrame, s: Settlement, k: number, st: StyleKey): void;
    presentIn(s: Settlement): boolean;
    dispose(): void;
}

/** The animated water under the settlement; the program stays with the caller. */
export function createWaterLayer(gl: WebGL2RenderingContext, prog: Program): WaterLayer {
    const mTex = createTexture(gl);

    const fTex = createTexture(gl);

    const seaTex = createTexture(gl, { repeat: true });

    let seaDirty = true;

    let fieldDirty = true;

    let painted: PaintedWater | undefined;

    let field: ReturnType<typeof waterField> = null;

    function uploadSea(images: Map<string, CanvasImageSource>): void {
        if (!seaDirty) return;

        const sea = images.get(SETTLEMENT_TEXTURES.sea);

        if (sea) uploadImage(gl, seaTex, sea as TexImageSource);

        seaDirty = false;
    }

    function uploadField(s: Settlement): void {
        if (!fieldDirty) return;

        fieldDirty = false;
        field = waterField(s, painted);

        if (!field) return;

        for (const [tx, data] of [[mTex, field.m], [fTex, field.flow]] as const) {
            gl.bindTexture(gl.TEXTURE_2D, tx);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, field.w, field.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
        }
    }

    return {
        invalidate() {
            fieldDirty = true;
        },
        invalidateSea() {
            seaDirty = true;
        },
        setPainted(water) {
            painted = water;
            fieldDirty = true;
        },
        update(s, images) {
            uploadSea(images);
            uploadField(s);
        },
        draw(frame, s, k, st) {
            if (!field) return;

            gl.useProgram(prog.program);
            setFrameUniforms(gl, prog, frame, s, k);
            gl.uniform1f(prog.uniform('uTime'), frame.time);
            gl.uniform1f(prog.uniform('uStyle'), st === 'p' ? 1 : 0);
            gl.uniform1i(prog.uniform('uM'), UNIT.m);
            gl.uniform1i(prog.uniform('uF'), UNIT.f);
            gl.uniform1i(prog.uniform('uT'), UNIT.t);
            bindUnit(gl, UNIT.m, mTex);
            bindUnit(gl, UNIT.f, fTex);
            bindUnit(gl, UNIT.t, seaTex);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        },
        presentIn: (s) => hasWater(s) || !!painted,
        dispose() {
            for (const t of [mTex, fTex, seaTex]) gl.deleteTexture(t);
        },
    };
}
