import { atlasToneOf, stampLookOf, worldScaleOf } from '@/lib/constants/terrain/world-channels';
import type { ScatterParams } from '@/lib/workers/terrain-jobs';
import type { TerrainScene } from '@/types/maps/terrain';

/** Scene inputs of the mask-derived passes (blur, relief, auto-stamp scatter); equal keys mean they need no rerun while the masks are unchanged. */
export const scatterKeyOf = (s: TerrainScene): string => `${s.style}:${s.seed}:${stampLookOf(s)}:${worldScaleOf(s)}:${atlasToneOf(s)}`;

export const scatterParamsOf = (scene: TerrainScene): ScatterParams => ({
    size: scene.size,
    seed: scene.seed,
    style: scene.style,
    worldScale: worldScaleOf(scene),
    look: stampLookOf(scene),
    tone: atlasToneOf(scene),
});
