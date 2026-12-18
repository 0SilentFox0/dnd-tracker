import { WORLD_CHANNELS, WORLD_MASK_COUNT, WORLD_SYMBOLS } from '@/lib/constants/terrain/world-channels';
import { createMaskSet, type MaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyScene } from '@/lib/utils/terrain/scene';
import { worldMaskSize } from '@/lib/utils/terrain/world-size';
import type { TerrainScene, TerrainStyle } from '@/types/terrain';

export function emptyWorldScene(
    size: { w: number; h: number },
    style: TerrainStyle,
    seed: number,
): TerrainScene {
    const scene = emptyScene('world', size, style, seed, 'ocean');

    scene.materials = [...WORLD_CHANNELS];

    return scene;
}

export function isWorldChannelScene(scene: TerrainScene): boolean {
    return (
        scene.mode === 'world' &&
        scene.materials.length === WORLD_CHANNELS.length &&
        scene.materials.every((m, i) => m === WORLD_CHANNELS[i])
    );
}

export function normalizeWorldScene(scene: TerrainScene): TerrainScene {
    if (isWorldChannelScene(scene)) {
        return scene;
    }

    const next = emptyWorldScene(scene.size, scene.style, scene.seed);

    const symbols: readonly string[] = WORLD_SYMBOLS;

    next.stamps = scene.stamps.filter((s) => symbols.includes(s.t));
    next.paths = scene.paths.filter((p) => p.kind === 'road');
    next.labels = scene.labels;

    return next;
}

export function worldMaskSet(size: { w: number; h: number }): MaskSet {
    const { w, h } = worldMaskSize(size.w, size.h);

    return createMaskSet(w, h, WORLD_MASK_COUNT);
}
