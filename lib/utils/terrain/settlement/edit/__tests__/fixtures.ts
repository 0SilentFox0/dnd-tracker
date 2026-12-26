import { generateSettlement } from '@/lib/utils/terrain/generate/settlement';
import type { PlaceOptions } from '@/lib/utils/terrain/settlement/edit/factory-kit';
import type { Settlement } from '@/types/maps/terrain';

export const OPT: PlaceOptions = { rot: 0, size: 1, yards: true, roof: 'auto', shape: 'auto', road: 'dirt', dens: 0.55, rad: 70 };

let cached: Settlement | null = null;

export function alpha(): Settlement {
    cached ??= generateSettlement({ seedKey: 'alpha', kind: 'village', w: 1400, h: 1000, wall: false, river: true, coast: false }).settlement;

    return cached;
}

let walled: Settlement | null = null;

export function walledTown(): Settlement {
    walled ??= generateSettlement({ seedKey: 'alpha', kind: 'town', w: 1400, h: 1000, wall: true, river: false, coast: false }).settlement;

    return walled;
}

export const dry = (s: Settlement): Settlement => ({ ...s, river: null, coast: null, ponds: [] });

export const bare = (s: Settlement): Settlement => ({
    ...s,
    fields: [],
    houses: [],
    yards: [],
    uyards: [],
    uplazas: [],
    ubaileys: [],
    utowers: [],
    towers: [],
    decor: [],
    stalls: [],
    uwalls: [],
    docks: [],
    bridges: [],
    greens: [],
    gates: [],
});
