import { CLEARED } from '@/lib/utils/terrain/generate/settlement';
import type { Settlement } from '@/types/terrain';

const USER_KEYS = ['utowers', 'uwalls', 'ugates', 'uyards', 'uplazas', 'ubaileys'] as const;

/** Drops everything built (generated and placed); river, coast, ponds and the size/name stay. */
export function stripSettlement(s: Settlement): Settlement {
    const out = { ...s } as unknown as Record<string, unknown>;

    for (const key of [...CLEARED, ...USER_KEYS]) out[key] = [];

    return { ...(out as unknown as Settlement), castle: null, cityPoly: null, wallPoly: null, hallId: null };
}
