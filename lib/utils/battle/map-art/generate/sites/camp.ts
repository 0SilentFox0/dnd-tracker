import type { BiomeDef } from '../biomes';
import { cellAt, type GenDraft, keyAt } from '../draft';
import { floorCodes } from '../floor-codes';
import type { GenParams } from '../types';
import { KEEP, placeInZone, scatterIn, type Zone } from './shared';

import { type Rng, shuffled } from '@/lib/utils/common/rng';

const RADII = [3, 2] as const;

const gladeOffsets = (r: number): [number, number][] => {
    const out: [number, number][] = [];

    for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= (r + 0.5) ** 2) out.push([dx, dy]);

    return out;
};

function findCentre(d: GenDraft, offsets: [number, number][], r: number, rnd: Rng): { x: number; y: number } | null {
    const centres: { x: number; y: number }[] = [];

    for (let y = r; y < d.rows - r; y++)
        for (let x = r; x < d.cols - r; x++)
            if (offsets.every(([dx, dy]) => !d.keepClear.has(keyAt(x + dx, y + dy)))) centres.push({ x, y });

    return centres.length ? centres[Math.floor(rnd() * centres.length)] : null;
}

export function placeCamp(d: GenDraft, p: GenParams, b: BiomeDef, rnd: Rng): void {
    for (const r of RADII) {
        const offsets = gladeOffsets(r);

        const c = findCentre(d, offsets, r, rnd);

        if (!c) continue;

        const glade = offsets.map(([dx, dy]) => [c.x + dx, c.y + dy] as const);

        const keys = glade.map(([x, y]) => keyAt(x, y));

        const inGlade = new Set(keys);

        const ground = floorCodes(b.clearing)[0];

        for (const [x, y] of glade) d.floor[cellAt(d, x, y)] = ground;

        const tentKeys = glade
            .filter(([x, y]) => Math.abs(x - c.x) > 1 || Math.abs(y - c.y) > 1)
            .map(([x, y]) => keyAt(x, y));

        const ring = new Set(tentKeys);

        const zone: Zone = { allowed: (k) => ring.has(k), taken: new Set() };

        placeInZone(d, { allowed: (k) => inGlade.has(k), taken: new Set() }, 'campfire', c.x, c.y, {
            keep: KEEP.anchor,
        });

        scatterIn(d, zone, rnd, shuffled(rnd, tentKeys), ['tent'], 2 + Math.floor(rnd() * 3), KEEP.core);
        scatterIn(d, zone, rnd, tentKeys, ['crate', 'barrel'], 1 + Math.floor(rnd() * 2));

        if (p.timeOfDay !== 'day')
            scatterIn(d, zone, rnd, tentKeys, ['brazier'], 1 + Math.floor(rnd() * 2));

        for (const k of keys) d.keepClear.add(k);

        return;
    }
}
