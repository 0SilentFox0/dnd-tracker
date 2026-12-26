import { scatterKeyOf } from '@/lib/utils/canvas/terrain/world/scatter/key';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { Scatter } from '@/lib/workers/terrain-jobs';
import type { TerrainScene } from '@/types/maps/terrain';

const ready = new WeakMap<MaskSet, { key: string; scatter: Scatter }>();

const keyOf = (scene: TerrainScene) => `${scatterKeyOf(scene)}:${scene.size.w}x${scene.size.h}`;

/** Stamps made together with a map: they wait for the first renderer that shows its masks. */
export function keepScatter({ scene, masks }: { scene: TerrainScene; masks: MaskSet }, scatter: Scatter): void {
    ready.set(masks, { key: keyOf(scene), scatter });
}

/** The masks were edited before anyone showed them: their stamps are made anew. */
export const dropScatter = (masks: MaskSet): void => void ready.delete(masks);

/** Given out once, because the masks change in place afterwards. */
export function takeScatter(scene: TerrainScene, masks: MaskSet): Scatter | null {
    const kept = ready.get(masks);

    ready.delete(masks);

    return kept?.key === keyOf(scene) ? kept.scatter : null;
}
