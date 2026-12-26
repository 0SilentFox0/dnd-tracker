import { type GenDraft, inDraft, keyAt } from '../draft';
import type { Pass } from './pass';

import { ORTHO_DIRS, parseCellKey } from '@/lib/utils/battle/grid/geometry';
import { edgeKeyBetween } from '@/lib/utils/battle/grid/obstacles/edge-keys';
import { stampCells } from '@/lib/utils/battle/map-art/stamps/cells';

const MAX_ROUNDS = 24;

const hasWalls = (d: GenDraft): boolean => {
    for (const _ in d.walls) return true;

    return false;
};

/** a wall edge blocks the step unless a door sits on it */
function stepOpen(d: GenDraft, from: { x: number; y: number }, to: { x: number; y: number }): boolean {
    const edge = edgeKeyBetween('square', from, to);

    return !edge || d.walls[edge] === undefined || d.openings[edge]?.kind === 'door';
}

function orthoKeys(key: string, d: GenDraft, walled: boolean): string[] {
    const from = parseCellKey(key);

    return ORTHO_DIRS.filter(([dx, dy]) => inDraft(d, from.x + dx, from.y + dy))
        .filter(([dx, dy]) => !walled || stepOpen(d, from, { x: from.x + dx, y: from.y + dy }))
        .map(([dx, dy]) => keyAt(from.x + dx, from.y + dy));
}

export function passableComponents(
    d: GenDraft,
    blocked: ReadonlySet<string>
): string[][] {
    const walled = hasWalls(d);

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

                for (const n of orthoKeys(k, d, walled))
                    if (!blocked.has(n) && !seen.has(n)) {
                        seen.add(n);
                        stack.push(n);
                    }
            }

            comps.push(comp);
        }

    return comps;
}

/** Doors through wall edges that alone separate regions; returns false when no such edge exists. */
function punchDoors(d: GenDraft, comps: string[][], owner: Map<string, number>, main: number): boolean {
    const parent = comps.map((_, i) => i);

    const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));

    let punched = false;

    // plain walls first, a window or bars only when nothing else borders the region
    for (const plain of [true, false])
        comps.forEach((comp, ci) => {
            if (ci === main) return;

            for (const k of comp) {
                const from = parseCellKey(k);

                for (const [dx, dy] of ORTHO_DIRS) {
                    const to = { x: from.x + dx, y: from.y + dy };

                    const o = inDraft(d, to.x, to.y) ? owner.get(keyAt(to.x, to.y)) : undefined;

                    if (o === undefined || find(o) === find(ci)) continue;

                    const edge = edgeKeyBetween('square', from, to);

                    if (!edge || d.walls[edge] === undefined || (plain && d.openings[edge])) continue;

                    d.openings[edge] = { kind: 'door', material: 'wood' };
                    parent[find(ci)] = find(o);
                    punched = true;
                }
            }
        });

    return punched;
}

export const connectivityPass: Pass = (d) => {
    const walled = hasWalls(d);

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
                for (const n of orthoKeys(k, d, walled)) {
                    const o = owner.get(n);

                    if (o !== undefined) out.add(o);
                }

            return out;
        };

        const drop = new Set<number>();

        // tier 1: a stamp touching two regions separates them; free one per join (union-find)
        const parent = comps.map((_, i) => i);

        const find = (i: number): number =>
            parent[i] === i ? i : (parent[i] = find(parent[i]));

        // lowest keep priority is sacrificed first (scatter 0, site props, tents, campfire)
        const keepOf = (si: number) => d.keep.get(d.stamps[si].id) ?? 0;

        const order = perStamp.map((_, si) => si).sort((a, b) => keepOf(a) - keepOf(b));

        for (const si of order) {
            const regs = [...touching(perStamp[si])];

            if (regs.length < 2 || new Set(regs.map(find)).size < 2) continue;

            drop.add(si);
            regs.forEach((r) => (parent[find(r)] = find(regs[0])));
        }

        // a door beats dropping stamps when walls alone seal a region
        if (!drop.size && punchDoors(d, comps, owner, main)) continue;

        // tier 2: a thicker wall, so free the stamps bordering a non-main region, lowest priority first
        const borders = (si: number) => [...touching(perStamp[si])].some((o) => o !== main);

        for (const top of [...new Set(order.map(keepOf))]) {
            if (drop.size) break;

            order.filter((si) => keepOf(si) <= top && borders(si)).forEach((si) => drop.add(si));
        }

        if (!drop.size) break;

        d.stamps = d.stamps.filter((_, si) => !drop.has(si));
    }

    // last resort: without stamps only wall edges can still split the map
    d.stamps = [];
};
