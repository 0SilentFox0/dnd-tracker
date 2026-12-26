import { fetchMaskBlob } from '@/lib/api/terrain';
import type { WorldScale } from '@/lib/constants/terrain/world-channels';
import { loadMaskSet } from '@/lib/utils/canvas/terrain/bake/load-masks';
import { createMaskSet, type MaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyLocationScene, normalizeLocationScene } from '@/lib/utils/terrain/settlement/scene';
import {
    emptyWorldScene,
    keepsWorldMasks,
    normalizeWorldScene,
    padWorldMasks,
    worldMaskSet,
} from '@/lib/utils/terrain/world/scene';
import { worldMaskSize } from '@/lib/utils/terrain/world-size';
import type { TerrainArtRecord, TerrainScene } from '@/types/maps/terrain';

type WorldMapMode = 'world' | 'location';

export interface OpenedScene {
    scene: TerrainScene;
    masks: MaskSet;
    mode: WorldMapMode;
}

export const randomSeed = () => Math.floor(Math.random() * 2 ** 31);

function emptyMasks(mode: WorldMapMode, { size }: TerrainScene): MaskSet {
    if (mode === 'world') return worldMaskSet(size);

    const { w, h } = worldMaskSize(size.w, size.h);

    return createMaskSet(w, h, 1);
}

export function openBlank(mode: WorldMapMode, size: TerrainScene['size'], worldScale: WorldScale): OpenedScene {
    const scene =
        mode === 'world'
            ? { ...emptyWorldScene(size, 'color', randomSeed()), worldScale }
            : emptyLocationScene(size, randomSeed());

    return { scene, masks: emptyMasks(mode, scene), mode };
}

/** Null when the masks cannot be loaded. */
export async function openStored(
    stored: TerrainScene,
    entryMode: WorldMapMode,
    { sceneVersion, bakedSceneVersion }: Pick<TerrainArtRecord, 'sceneVersion' | 'bakedSceneVersion'>
): Promise<(OpenedScene & { bakePending: boolean }) | null> {
    const masks = await loadMaskSet(stored.masks, fetchMaskBlob);

    if (!masks) return null;

    // a nested map may hold a saved world scene; the saved mode wins over the entry default
    const mode = stored.mode === 'world' ? 'world' : entryMode;

    const scene = mode === 'world' ? normalizeWorldScene(stored) : normalizeLocationScene(stored);

    // a normalized (old-format) scene must not inherit masks of the old layout
    const keep = mode === 'world' ? keepsWorldMasks(stored) : !!stored.settlement;

    if (!keep) return { scene, masks: emptyMasks(mode, scene), mode, bakePending: false };

    return {
        scene,
        masks: mode === 'world' ? padWorldMasks(masks) : masks,
        mode,
        // a scene of an old format opens changed, and its bake would not be of what is stored
        bakePending: scene === stored && bakedSceneVersion !== sceneVersion,
    };
}
