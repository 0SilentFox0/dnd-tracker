import type { BiomeDef } from '../biomes';
import { cellAt, type GenDraft, inDraft, keyAt } from '../draft';
import { floorCodes } from '../floor-codes';
import type { GenParams } from '../types';
import { placeInZone, scatterIn, type Zone } from './shared';

import { type Rng, shuffled } from '@/lib/utils/common/rng';

const RADII = [3, 2] as const;

const gladeOf = (cx: number, cy: number, r: number): [number, number][] => {
    const out: [number, number][] = [];

    for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++)
            if (dx * dx + dy * dy <= (r + 0.5) ** 2) out.push([cx + dx, cy + dy]);

    return out;
};

function findCentre(d: GenDraft, r: number, rnd: Rng): { x: number; y: number } | null {
    const centres: { x: number; y: number }[] = [];

    for (let y = r; y < d.rows - r; y++)
        for (let x = r; x < d.cols - r; x++)
            if (gladeOf(x, y, r).every(([gx, gy]) => inDraft(d, gx, gy) && !d.keepClear.has(keyAt(gx, gy))))
                centres.push({ x, y });

    return centres.length ? centres[Math.floor(rnd() * centres.length)] : null;
}

export function placeCamp(d: GenDraft, p: GenParams, b: BiomeDef, rnd: Rng): void {
    for (const r of RADII) {
        const c = findCentre(d, r, rnd);

        if (!c) continue;

        const glade = gladeOf(c.x, c.y, r);

        const keys = glade.map(([x, y]) => keyAt(x, y));

        const inGlade = new Set(keys);

        const ground = floorCodes(b.clearing)[0];

        for (const [x, y] of glade) d.floor[cellAt(d, x, y)] = ground;

        const tentKeys = keys.filter((k) => {
            const [x, y] = k.split(':').map(Number);

            return Math.abs(x - c.x) > 1 || Math.abs(y - c.y) > 1;
        });

        const ring = new Set(tentKeys);

        const zone: Zone = { allowed: (k) => ring.has(k), taken: new Set() };

        placeInZone(d, { allowed: (k) => inGlade.has(k), taken: new Set() }, 'campfire', c.x, c.y);

        scatterIn(d, zone, rnd, shuffled(rnd, tentKeys), ['tent'], 2 + Math.floor(rnd() * 3));
        scatterIn(d, zone, rnd, tentKeys, ['crate', 'barrel'], 1 + Math.floor(rnd() * 2));

        if (p.timeOfDay !== 'day')
            scatterIn(d, zone, rnd, tentKeys, ['brazier'], 1 + Math.floor(rnd() * 2));

        for (const k of keys) d.keepClear.add(k);

        return;
    }
}
