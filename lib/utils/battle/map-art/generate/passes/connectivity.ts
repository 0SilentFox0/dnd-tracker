import { type GenDraft, inDraft, keyAt } from '../draft';
import type { Pass } from './pass';

import { parseCellKey } from '@/lib/utils/battle/grid/geometry';
import { stampCells } from '@/lib/utils/battle/map-art/stamp-cells';

const ORTHO = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
] as const;

const MAX_ROUNDS = 24;

function orthoKeys(key: string, d: GenDraft): string[] {
    const { x, y } = parseCellKey(key);

    return ORTHO.filter(([dx, dy]) => inDraft(d, x + dx, y + dy)).map(([dx, dy]) =>
        keyAt(x + dx, y + dy)
    );
}

export function passableComponents(
    d: GenDraft,
    blocked: ReadonlySet<string>
): string[][] {
    const seen = new Set<string>();

    const comps: string[][] = [];

    for (let y = 0; y < d.rows; y++)
        for (let x = 0; x < d.cols; x++) {
            const start = keyAt(x, y);

            if (blocked.has(start) || seen.has(start)) continue;

            const comp: string[] = [];

            const stack = [start];

            seen.add(start);

            while (stack.length) {
                const k = stack.pop() as string;

                comp.push(k);

                for (const n of orthoKeys(k, d))
                    if (!blocked.has(n) && !seen.has(n)) {
                        seen.add(n);
                        stack.push(n);
                    }
            }

            comps.push(comp);
        }

    return comps;
}

export const connectivityPass: Pass = (d) => {
    const dims = { cols: d.cols, rows: d.rows, gridType: 'square' as const };

    for (let round = 0; round < MAX_ROUNDS; round++) {
        const perStamp = d.stamps.map((s) => stampCells([s], dims).blocked);

        const blocked = new Set(perStamp.flatMap((cells) => [...cells]));

        const comps = passableComponents(d, blocked);

        if (comps.length <= 1) return;

        const owner = new Map<string, number>();

        comps.forEach((c, i) => c.forEach((k) => owner.set(k, i)));

        const main = comps.reduce((m, c, i) => (c.length > comps[m].length ? i : m), 0);

        const touching = (cells: Set<string>): Set<number> => {
            const out = new Set<number>();

            for (const k of cells)
                for (const n of orthoKeys(k, d)) {
                    const o = owner.get(n);

                    if (o !== undefined) out.add(o);
                }

            return out;
        };

        const drop = new Set<number>();

        // tier 1: a stamp touching two regions is what separates them
        perStamp.forEach((cells, si) => {
            if (touching(cells).size >= 2) drop.add(si);
        });

        // tier 2: a thicker wall, so free every stamp that borders a non-main region
        if (!drop.size)
            perStamp.forEach((cells, si) => {
                if ([...touching(cells)].some((o) => o !== main)) drop.add(si);
            });

        d.stamps = d.stamps.filter((_, si) => !drop.has(si));
    }

    // guaranteed fallback: with no stamps the map is one region
    d.stamps = [];
};
