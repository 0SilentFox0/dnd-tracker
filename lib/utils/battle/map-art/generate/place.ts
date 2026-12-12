import { keyAt } from './draft';

import type { StampDef } from '@/lib/constants/map-art/stamps';
import { UNIT } from '@/lib/utils/battle/grid/layout';
import type { MapArtStamp } from '@/types/battle-map';

export function footprintKeys(def: StampDef, x: number, y: number): string[] {
    const keys: string[] = [];

    for (let dy = 0; dy < def.rows; dy++)
        for (let dx = 0; dx < def.cols; dx++) keys.push(keyAt(x + dx, y + dy));

    return keys;
}

export function makeStamp(
    def: StampDef,
    x: number,
    y: number,
    o: { id: string; rot: 0 | 90 | 180 | 270; flip: boolean }
): MapArtStamp {
    return {
        id: o.id,
        asset: def.id,
        x: (x + def.cols / 2) * UNIT,
        y: (y + def.rows / 2) * UNIT,
        rot: o.rot,
        scale: 1,
        flip: o.flip,
        z: 0,
    };
}
