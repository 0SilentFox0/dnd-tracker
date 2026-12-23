import type { Settlement } from '@/types/terrain';

const BASE_KEYS = [
    'fields',
    'roads',
    'paths',
    'yards',
    'lots',
    'plazas',
    'greens',
    'river',
    'coast',
    'ponds',
    'cityPoly',
    'castle',
    'stalls',
    'seedKey',
    'w',
    'h',
    'hallId',
    'biome',
] as const;

const WATER_KEYS = ['river', 'coast', 'ponds', 'w', 'h', 'seedKey', 'kind'] as const;

const hasHall = (x: Settlement) => x.houses.some((h) => h.id === x.hallId);

const differs = (a: Settlement, b: Settlement, keys: readonly (keyof Settlement)[]) => keys.some((k) => a[k] !== b[k]);

export const baseChanged = (a: Settlement, b: Settlement): boolean => differs(a, b, BASE_KEYS) || hasHall(a) !== hasHall(b);

export const waterChanged = (a: Settlement, b: Settlement): boolean => differs(a, b, WATER_KEYS);
