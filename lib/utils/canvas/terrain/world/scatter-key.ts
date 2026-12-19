import { atlasToneOf, stampLookOf, worldScaleOf } from '@/lib/constants/terrain/world-channels';
import type { TerrainScene } from '@/types/terrain';

/** Scene inputs of the mask-derived passes (blur, relief, auto-stamp scatter); equal keys mean they need no rerun while the masks are unchanged. */
export const scatterKeyOf = (s: TerrainScene): string => `${s.style}:${s.seed}:${stampLookOf(s)}:${worldScaleOf(s)}:${atlasToneOf(s)}`;
