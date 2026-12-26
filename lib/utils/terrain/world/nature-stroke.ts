import { landObjectTypes,type ObjectType } from './object-types';

import { atlasTable } from '@/lib/constants/terrain/atlas';
import { STAMP_CATALOG } from '@/lib/constants/terrain/stamps';
import { atlasToneOf, type NatureBrush, stampLookOf, worldScaleOf } from '@/lib/constants/terrain/world-channels';
import type { TerrainScene } from '@/types/maps/terrain';

const LIMITS: Record<NatureBrush, { painted: number; schematic: number }> = {
    forest: { painted: 1 / 75, schematic: 1 / 120 },
    mount: { painted: 1 / 45, schematic: 1 / 40 },
    hills: { painted: 1 / 35, schematic: Infinity },
};

/** Looks without a hills carpet (schematic, bright tone) always place hills as objects. */
const limitOf = (scene: TerrainScene, brush: NatureBrush) =>
    brush === 'hills' && atlasTable(atlasToneOf(scene), 'carpet').sets.hills.density === 0
        ? Infinity
        : LIMITS[brush][stampLookOf(scene)];

/** Largest object of a small brush, relative to the catalog footprint. */
const MAX_SCALE: Record<NatureBrush, number> = { forest: 0.65, mount: 0.65, hills: 4 };

const STROKE_KINDS: Record<NatureBrush, number> = { forest: 2, mount: 1, hills: 1 };

/** Coverage a nature stroke paints: every density stays above the level where the carpets start to scatter. */
export const natureLevel = (density: number) => 0.42 + 0.58 * density;

/**
 * A brush too small for the scattered carpets (the blur eats the dab, or no grid cell falls into it) places
 * single objects as wide as the brush instead; null = the brush is big enough to paint the mask.
 */
export function smallNatureStroke(
    scene: TerrainScene,
    brush: NatureBrush,
    radius: number,
): { kinds: string[]; width: number; scaleOf(kind: string): number } | null {
    const look = stampLookOf(scene);

    const long = Math.max(scene.size.w, scene.size.h, 1);

    if (radius >= limitOf(scene, brush) * long) return null;

    const type: ObjectType | undefined = landObjectTypes(scene.style, look).find((x) => x.brush === brush);

    if (!type) return null;

    const kinds = type.stamps.slice(0, STROKE_KINDS[brush]);

    const natural = (kind: string) => STAMP_CATALOG[scene.style][kind].footprint * long;

    const cap = brush === 'hills' ? MAX_SCALE.hills : MAX_SCALE[brush] / Math.sqrt(worldScaleOf(scene));

    const width = Math.min(radius * 2, natural(kinds[0]) * cap);

    return { kinds, width, scaleOf: (kind) => width / natural(kind) };
}
