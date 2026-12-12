import { type GenDraft, inDraft } from '../draft';
import { footprintKeys, makeStamp, type StampRot } from '../place';

import { stampDef } from '@/lib/constants/map-art/stamps';
import { parseCellKey } from '@/lib/utils/battle/grid/geometry';
import { type Rng, shuffled } from '@/lib/utils/common/rng';
import type { MapArtStamp } from '@/types/battle-map';

export interface Zone {
    allowed: (key: string) => boolean;
    taken: Set<string>;
}

export const freeZone = (d: GenDraft): Zone => ({
    allowed: (key) => {
        const { x, y } = parseCellKey(key);

        return inDraft(d, x, y) && !d.keepClear.has(key);
    },
    taken: new Set(),
});

const ROTATIONS: readonly StampRot[] = [0, 90, 180, 270];

export function placeInZone(
    d: GenDraft,
    zone: Zone,
    assetId: string,
    x: number,
    y: number,
    o: { rot?: StampRot; flip?: boolean } = {}
): MapArtStamp | null {
    const def = stampDef(assetId);

    if (!def) return null;

    const rot = o.rot ?? 0;

    const keys = footprintKeys(def, x, y, rot);

    if (keys.some((k) => !zone.allowed(k) || zone.taken.has(k))) return null;

    const stamp = makeStamp(def, x, y, {
        id: `site-${d.stamps.length}`,
        rot,
        flip: o.flip ?? false,
    });

    d.stamps.push(stamp);

    for (const k of keys) {
        zone.taken.add(k);
        d.keepClear.add(k);
    }

    return stamp;
}

/** Tries shuffled cells with the assets in turn (random rotation/flip) until `count` are placed. */
export function scatterIn(
    d: GenDraft,
    zone: Zone,
    rnd: Rng,
    cells: readonly string[],
    assets: readonly string[],
    count: number
): number {
    let placed = 0;

    for (const k of shuffled(rnd, cells)) {
        if (placed >= count) break;

        const { x, y } = parseCellKey(k);

        const asset = assets[Math.floor(rnd() * assets.length)];

        if (
            placeInZone(d, zone, asset, x, y, {
                rot: ROTATIONS[Math.floor(rnd() * 4)],
                flip: rnd() < 0.5,
            })
        )
            placed++;
    }

    return placed;
}
