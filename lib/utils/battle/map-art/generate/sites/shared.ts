import { freeAt, type GenDraft } from '../draft';
import { footprintKeys, makeStamp, ROTATIONS, type StampRot } from '../place';

import { stampDef } from '@/lib/constants/map-art/stamps';
import { parseCellKey } from '@/lib/utils/battle/grid/geometry';
import { type Rng, shuffled } from '@/lib/utils/common/rng';
import type { MapArtStamp } from '@/types/maps/battle-map';

/** connectivity frees lower values first; scatter stamps count as 0 */
export const KEEP = { prop: 1, core: 2, anchor: 3 } as const;

export interface Zone {
    allowed: (key: string) => boolean;
    taken: Set<string>;
}

export const freeZone = (d: GenDraft): Zone => ({
    allowed: (key) => {
        const { x, y } = parseCellKey(key);

        return freeAt(d, x, y);
    },
    taken: new Set(),
});

export function placeInZone(
    d: GenDraft,
    zone: Zone,
    assetId: string,
    x: number,
    y: number,
    o: { rot?: StampRot; flip?: boolean; keep?: number } = {}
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
    d.keep.set(stamp.id, o.keep ?? KEEP.prop);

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
    count: number,
    keep?: number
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
                keep,
            })
        )
            placed++;
    }

    return placed;
}
