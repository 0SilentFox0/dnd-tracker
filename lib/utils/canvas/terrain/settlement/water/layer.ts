import { SETTLEMENT_TEXTURES } from '@/lib/constants/terrain/settlement';
import { bindUnit, createTexture, type Program, uploadImage } from '@/lib/utils/canvas/gl';
import { setFrameUniforms, type SettlementFrame } from '@/lib/utils/canvas/terrain/settlement/render/frame';
import type { StyleKey } from '@/lib/utils/canvas/terrain/settlement/style';
import { hasWater, type PaintedWater, type WaterField, waterField, type WaterSource } from '@/lib/utils/canvas/terrain/settlement/water/tex';
import type { TerrainWorker } from '@/lib/workers/terrain-client';
import type { Settlement } from '@/types/maps/terrain';

const UNIT = { m: 0, f: 1, t: 2 } as const;

export interface WaterLayer {
    /** The rivers, the coast or the ponds changed. */
    invalidate(): void;
    invalidateSea(): void;
    /** Water painted with ground materials, on top of the water of the settlement. */
    setPainted(water: PaintedWater | null): void;
    /** Starts what is to be computed; the water of before is drawn until it is ready. */
    update(s: Settlement, images: Map<string, CanvasImageSource>): void;
    readonly busy: boolean;
    /** The water that is drawn; null = none. */
    readonly field: WaterField | null;
    /** For a picture that cannot wait for the worker. */
    finish(s: Settlement): void;
    draw(frame: SettlementFrame, s: Settlement, k: number, st: StyleKey): void;
    presentIn(s: Settlement): boolean;
    dispose(): void;
}

const sourceOf = ({ w, h, seedKey, kind, river, coast, ponds }: Settlement): WaterSource => ({ w, h, seedKey, kind, river, coast, ponds });

/** The water that is drawn: where it lies and how it flows. */
function createFieldTextures(gl: WebGL2RenderingContext) {
    const mTex = createTexture(gl);

    const fTex = createTexture(gl);

    let field: WaterField | null = null;

    return {
        show(next: WaterField | null): void {
            field = next;

            if (!field) return;

            for (const [tx, data] of [[mTex, field.m], [fTex, field.flow]] as const) {
                gl.bindTexture(gl.TEXTURE_2D, tx);
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, field.w, field.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
            }
        },
        get value() {
            return field;
        },
        bind(): void {
            bindUnit(gl, UNIT.m, mTex);
            bindUnit(gl, UNIT.f, fTex);
        },
        dispose(): void {
            for (const t of [mTex, fTex]) gl.deleteTexture(t);
        },
    };
}

/** The animated water under the settlement; the program stays with the caller, `onReady` tells that nothing is computed any more: new water is there, or it failed. */
export function createWaterLayer(gl: WebGL2RenderingContext, prog: Program, worker: Pick<TerrainWorker, 'run'>, onReady: () => void): WaterLayer {
    const field = createFieldTextures(gl);

    const seaTex = createTexture(gl, { repeat: true });

    let seaDirty = true;

    let fieldDirty = true;

    let painted: PaintedWater | null = null;

    /** The water in work; an answer to an older one is dropped. */
    let running: Promise<WaterField | null> | null = null;

    let disposed = false;

    function uploadSea(images: Map<string, CanvasImageSource>): void {
        if (!seaDirty) return;

        const sea = images.get(SETTLEMENT_TEXTURES.sea);

        if (sea) uploadImage(gl, seaTex, sea as TexImageSource);

        seaDirty = false;
    }

    function finish(s: Settlement): void {
        if (!fieldDirty && !running) return;

        fieldDirty = false;
        running = null;
        field.show(waterField(s, painted ?? undefined));
    }

    function request(s: Settlement): void {
        // one at a time: what changes meanwhile is asked for once, after the answer
        if (!fieldDirty || running) return;

        if (!hasWater(s) && !painted) return finish(s);

        const extra = painted ?? undefined;

        const job = worker.run<'water'>(() => ({ job: { kind: 'water', source: sourceOf(s), painted: extra } }));

        if (!job) return finish(s);

        fieldDirty = false;
        running = job;
        void receive(job, () => waterField(s, extra));
    }

    /** `here` computes the same water on this thread, for a worker that failed. */
    async function receive(job: Promise<WaterField | null>, here: () => WaterField | null): Promise<void> {
        const current = () => !disposed && running === job;

        try {
            const next = await job.catch(() => (current() ? here() : null));

            if (current()) field.show(next);
        } catch (error) {
            console.error('[terrain] the water of the settlement cannot be shown', error);
        }

        if (!current()) return;

        running = null;
        onReady();
    }

    return {
        invalidate() {
            fieldDirty = true;
        },
        invalidateSea() {
            seaDirty = true;
        },
        setPainted(water) {
            if (painted === water) return;

            painted = water;
            fieldDirty = true;
        },
        update(s, images) {
            uploadSea(images);
            request(s);
        },
        get busy() {
            return fieldDirty || !!running;
        },
        get field() {
            return field.value;
        },
        finish,
        draw(frame, s, k, st) {
            if (!field.value) return;

            gl.useProgram(prog.program);
            setFrameUniforms(gl, prog, frame, s, k);
            gl.uniform1f(prog.uniform('uTime'), frame.time);
            gl.uniform1f(prog.uniform('uStyle'), st === 'p' ? 1 : 0);
            gl.uniform1i(prog.uniform('uM'), UNIT.m);
            gl.uniform1i(prog.uniform('uF'), UNIT.f);
            gl.uniform1i(prog.uniform('uT'), UNIT.t);
            field.bind();
            bindUnit(gl, UNIT.t, seaTex);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        },
        presentIn: (s) => hasWater(s) || !!painted,
        dispose() {
            disposed = true;

            field.dispose();
            gl.deleteTexture(seaTex);
        },
    };
}
