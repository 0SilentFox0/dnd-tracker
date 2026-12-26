import type { AtlasTone } from '@/lib/constants/terrain/atlas';
import { worldScaleOf } from '@/lib/constants/terrain/world-channels';
import type { TerrainFrame } from '@/lib/utils/canvas/terrain/renderer-types';
import { type BlurTargets, createBlurPass } from '@/lib/utils/canvas/terrain/world/blur-pass';
import { liftOf } from '@/lib/utils/canvas/terrain/world/lift';
import { createReliefPass } from '@/lib/utils/canvas/terrain/world/relief-pass';
import { type DirtyRect, unionRects } from '@/lib/utils/terrain/mask/brush';
import { groundFromScreen } from '@/lib/utils/terrain/world/relief';
import type { TerrainScene } from '@/types/maps/terrain';

export interface WorldFields {
    readonly blurred: BlurTargets | null;
    /** The scene of the last frame. */
    readonly scene: TerrainScene | null;
    /** Null when the relief programs do not compile; `ready` once it was drawn. */
    readonly relief: { height: WebGLTexture; shade: WebGLTexture; ready: boolean } | null;
    /** `dirty` (mask px) limits the blur recompute; omitted or null means the whole mask. */
    markDirty(dirty?: DirtyRect | null): void;
    /** The fields of this frame, recomputed after a change of the masks; null without masks. */
    refresh(frame: TerrainFrame): BlurTargets | null;
    /** The relief waits for the end of a stroke. */
    settleRelief(): void;
    setTone(tone: AtlasTone): void;
    groundAt(p: { x: number; y: number }): { x: number; y: number };
    dispose(): void;
}

/** Everything the world shaders read instead of the masks: the blurred channels and the relief made of them. */
export function createWorldFields(gl: WebGL2RenderingContext, triVao: WebGLVertexArrayObject): WorldFields | null {
    const blur = createBlurPass(gl, triVao);

    if (!blur) return null;

    const pass = createReliefPass(gl, triVao);

    const relief = pass && { height: pass.height, shade: pass.shade, ready: false };

    let blurred: BlurTargets | null = null;

    let scene: TerrainScene | null = null;

    let dirty = true;

    let region: DirtyRect | null = null;

    let whole = true;

    let reliefDirty = true;

    let reliefWanted = true;

    function runRelief(): void {
        if (!pass || !relief || !reliefWanted || !reliefDirty || dirty || !blurred || !scene) return;

        pass.run({ fields: blurred, scene, seed: scene.seed });
        reliefDirty = false;
        reliefWanted = false;
        relief.ready = true;
    }

    return {
        get blurred() {
            return blurred;
        },
        get scene() {
            return scene;
        },
        relief,
        markDirty(rect) {
            if (!rect) whole = true;
            else region = unionRects(region, rect);

            dirty = true;
            reliefDirty = true;
        },
        refresh({ maskTex, maskSize, scene: next }) {
            if (maskTex.length === 0 || maskSize.w < 1 || maskSize.h < 1) return null;

            if (dirty || !blurred) {
                blurred = blur.run(maskTex, maskSize, worldScaleOf(next), whole || !blurred ? null : region);
                dirty = false;
                region = null;
                whole = false;
            }

            scene = next;
            runRelief();

            return blurred;
        },
        settleRelief() {
            reliefWanted = reliefDirty;
            runRelief();
        },
        setTone: (tone) => pass?.setTone(tone),
        groundAt(p) {
            if (!pass || !relief?.ready || !scene || liftOf(scene) === 0) return p;

            return groundFromScreen(pass.readHeight(), scene.size, p);
        },
        dispose() {
            blur.dispose();
            pass?.dispose();
        },
    };
}
