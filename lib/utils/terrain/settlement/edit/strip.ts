import { CLEARED } from '@/lib/utils/terrain/generate/settlement';
import type { Settlement } from '@/types/maps/terrain';

const USER_KEYS = ['utowers', 'uwalls', 'ugates', 'uyards', 'uplazas', 'ubaileys'] as const;

/** Drops everything built (generated and placed); river, coast, ponds and the size/name stay. */
export function stripSettlement(s: Settlement): Settlement {
    const cleared = Object.fromEntries([...CLEARED, ...USER_KEYS].map((key) => [key, []])) as Partial<Settlement>;

    return { ...s, ...cleared, castle: null, cityPoly: null, wallPoly: null, hallId: null };
}
