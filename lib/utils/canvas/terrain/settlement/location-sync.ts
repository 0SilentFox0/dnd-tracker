import { settlementGround } from '@/lib/utils/canvas/terrain/settlement/ground-masks';
import { createSettlementPass, type SettlementPass, type SettlementView } from '@/lib/utils/canvas/terrain/settlement/pass';
import type { TopAlpha } from '@/lib/utils/canvas/terrain/settlement/top-alpha';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainScene } from '@/types/terrain';

const GROUND_INTERVAL_MS = 120;

export interface LocationSync {
    setScene(scene: TerrainScene, textures: Map<string, TexImageSource>): void;
    setLabels(labels: { north: string }): void;
    uploadMasks(set: MaskSet): void;
    /** Applies ground and the painted water field once the masks have come to rest (after a stroke, undo or load). */
    settle(): void;
    hasMasks(set: MaskSet): boolean;
    draw(w: number, h: number, view: SettlementView, time: number): void;
    bake(w: number, h: number, time: number): void;
    topAlpha(): TopAlpha | null;
    readonly animated: boolean;
    dispose(): void;
}

/** Owns the settlement pass of the renderer and keeps painted ground materials (masks) in sync with it. */
export function createLocationSync(gl: WebGL2RenderingContext, triVao: WebGLVertexArrayObject): LocationSync {
    let pass: SettlementPass | null = null;

    let labels: { north: string } | undefined;

    let scene: TerrainScene | null = null;

    let masks: MaskSet | null = null;

    const images = new Map<string, TexImageSource>();

    let sig = '';

    let lastAt = -Infinity;

    /** The masks as they are now went into the ground and the water field. */
    let settledNow = false;

    function refresh(settled: boolean): void {
        if (!pass || !scene || !masks) return;

        const ground = settlementGround(scene, masks, images as Map<string, CanvasImageSource>, scene.style);

        pass.setGround(ground.paint, ground.water ?? undefined, { cut: ground.cut, settled });
        lastAt = performance.now();
        settledNow = settled;
    }

    return {
        setScene(next, textures) {
            scene = next;
            pass ??= createSettlementPass(gl, triVao);

            if (!pass) {
                console.error('[terrain] settlement pass unavailable');

                return;
            }

            if (labels) pass.setLabels(labels);

            for (const [key, value] of textures) images.set(key, value);

            pass.setScene(next, textures);

            const { settlement } = next;

            const nextSig = [next.style, next.seed, next.materials, images.size, settlement?.w, settlement?.h].join('|');

            if (nextSig !== sig) {
                sig = nextSig;
                refresh(true);
            }
        },
        setLabels(next) {
            labels = next;
            pass?.setLabels(next);
        },
        uploadMasks(set) {
            masks = set;
            settledNow = false;

            if (performance.now() - lastAt >= GROUND_INTERVAL_MS) refresh(false);
        },
        settle() {
            if (!settledNow) refresh(true);
        },
        hasMasks: (set) => masks === set,
        draw: (w, h, view, time) => pass?.draw({ w, h, view, time }),
        bake: (w, h, time) => pass?.renderFull(w, h, time),
        topAlpha: () => pass?.topAlpha() ?? null,
        get animated() {
            return !!pass?.animated;
        },
        dispose() {
            pass?.dispose();
        },
    };
}
