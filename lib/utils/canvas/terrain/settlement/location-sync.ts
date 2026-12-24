import { createSettlementGround } from '@/lib/utils/canvas/terrain/settlement/ground-masks';
import { createSettlementPass, type SettlementPass, type SettlementView } from '@/lib/utils/canvas/terrain/settlement/pass';
import type { TopAlpha } from '@/lib/utils/canvas/terrain/settlement/top-alpha';
import type { DirtyRect } from '@/lib/utils/terrain/mask/brush';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainWorker } from '@/lib/workers/terrain-client';
import type { TerrainScene } from '@/types/terrain';

export interface LocationSync {
    setScene(scene: TerrainScene, textures: Map<string, TexImageSource>): void;
    setLabels(labels: { north: string }): void;
    /** Without `dirty` every mask is read anew; `only` names the mask textures that changed. */
    uploadMasks(set: MaskSet, dirty?: DirtyRect | null, only?: readonly number[] | null): void;
    /** Applies the painted water once the masks have come to rest (after a stroke, undo or load). */
    settle(): void;
    hasMasks(set: MaskSet): boolean;
    draw(w: number, h: number, view: SettlementView, time: number): void;
    /** Resolves when the view drawn last is complete. */
    painted(): Promise<void>;
    /** Resolves when `bake` has nothing to wait for. */
    ready(): Promise<void>;
    bake(w: number, h: number, time: number): void;
    topAlpha(): TopAlpha | null;
    readonly animated: boolean;
    dispose(): void;
}

/** Owns the settlement pass of the renderer and keeps painted ground materials (masks) in sync with it. */
export function createLocationSync(gl: WebGL2RenderingContext, triVao: WebGLVertexArrayObject, worker: Pick<TerrainWorker, 'run'>): LocationSync {
    let pass: SettlementPass | null = null;

    let labels: { north: string } | undefined;

    let scene: TerrainScene | null = null;

    let masks: MaskSet | null = null;

    const images = new Map<string, TexImageSource>();

    const ground = createSettlementGround();

    let sig = '';

    function reload(): void {
        if (!pass || !scene || !masks) return;

        ground.setSource({ scene, set: masks, tex: images as Map<string, CanvasImageSource>, style: scene.style });
        pass.touchGround(null);
        settle();
    }

    function settle(): void {
        pass?.setPaintedWater(ground.water());
    }

    return {
        setScene(next, textures) {
            scene = next;

            if (!pass) {
                pass = createSettlementPass(gl, triVao, worker);
                pass?.setGround(ground);
            }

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
                reload();
            }
        },
        setLabels(next) {
            labels = next;
            pass?.setLabels(next);
        },
        uploadMasks(set, dirty, only) {
            if (masks !== set || !dirty) {
                masks = set;
                reload();

                return;
            }

            const box = ground.touch(dirty, only);

            if (box) pass?.touchGround(box);
        },
        settle,
        hasMasks: (set) => masks === set,
        draw: (w, h, view, time) => pass?.draw({ w, h, view, time }),
        painted: () => pass?.painted() ?? Promise.resolve(),
        ready: () => pass?.ready() ?? Promise.resolve(),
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
