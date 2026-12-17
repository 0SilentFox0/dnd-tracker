import type { WorldParams } from '@/lib/utils/terrain/generate/world/params';
import type { MaterialId } from '@/types/terrain';

export const WORLD_ORDER: readonly MaterialId[] = [
    'sea-shallow',
    'land',
    'grass',
    'savanna',
    'desert',
    'tundra',
    'forest-floor',
    'jungle',
    'swamp',
    'snow',
    'mountain-rock',
    'volcanic',
    'lake',
];

export const slotOf = (id: MaterialId): number => WORLD_ORDER.indexOf(id);

/** Whittaker-style table; elevation overrides the climate on peaks. */
export function classifyLand(
    h: number,
    t: number,
    m: number,
    volcano: boolean,
    p: Pick<WorldParams, 'glaciers'>
): MaterialId {
    if (volcano) return 'volcanic';

    if (h > 0.86) return t < 0.4 && p.glaciers ? 'snow' : 'mountain-rock';

    if (h > 0.78) return 'mountain-rock';

    if (t < 0.18) return p.glaciers ? 'snow' : 'tundra';

    if (t < 0.34) return m > 0.45 ? 'forest-floor' : 'tundra';

    if (t < 0.62) {
        if (m < 0.22) return 'land';

        if (m < 0.5) return 'grass';

        if (m < 0.78) return 'forest-floor';

        return h < 0.56 ? 'swamp' : 'forest-floor';
    }

    if (m < 0.2) return 'desert';

    if (m < 0.42) return 'savanna';

    if (m < 0.65) return 'grass';

    return m > 0.8 && h < 0.56 ? 'swamp' : 'jungle';
}
