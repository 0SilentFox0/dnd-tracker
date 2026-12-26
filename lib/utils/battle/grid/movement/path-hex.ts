import { pathCells, type PathLimits, type PathRules } from './path-cells';

import { cellKey } from '@/lib/utils/battle/grid/geometry';
import { hexNeighbors } from '@/lib/utils/battle/grid/hex';
import { cellCenter } from '@/lib/utils/battle/grid/layout';
import type { GridPoint } from '@/types/battle/grid';

/** Among equal-cost routes prefers fewer occupied cells passed through, then the straightest. */
export function searchHex(
    rules: PathRules,
    { budget, target, maxCells = Infinity }: PathLimits
) {
    const { start } = rules;

    const cells = pathCells(rules);

    const at = (p: GridPoint) => cells.indexOf(p.x, p.y);

    const startAt = at(start);

    const goal = target ? at(target) : -1;

    const seen = new Float64Array(cells.count).fill(Infinity);

    const length = new Float64Array(cells.count);

    const through = new Float64Array(cells.count);

    const cost = new Map<string, number>();

    const parent = new Map<string, GridPoint>();

    const preds = new Map<string, GridPoint[]>();

    const buckets: GridPoint[][] = [[start]];

    let visited = 0;

    seen[startAt] = 0;

    for (let spent = 0; spent < buckets.length && spent < budget; spent++) {
        if ((goal >= 0 && seen[goal] <= spent) || visited >= maxCells) break;

        for (const cur of buckets[spent] ?? []) {
            const from = cellCenter(cur, 'hex');

            const curAt = at(cur);

            visited++;

            for (const next of hexNeighbors(cur)) {
                const step = cells.ground(next.x, next.y);

                const nextAt = at(next);

                const nextCost = spent + step;

                const known = seen[nextAt];

                if (
                    step === 0 ||
                    nextCost > budget ||
                    known < nextCost ||
                    cells.blocked(cur.x, cur.y, next.x, next.y)
                )
                    continue;

                const to = cellCenter(next, 'hex');

                const nextLength =
                    length[curAt] + Math.hypot(to.x - from.x, to.y - from.y);

                const free = cells.free(next.x, next.y);

                const nextThrough = through[curAt] + (free ? 0 : 1);

                const key = cellKey(next);

                if (known === nextCost) {
                    preds.get(key)?.push(cur);

                    if (
                        nextThrough > through[nextAt] ||
                        (nextThrough === through[nextAt] &&
                            nextLength >= length[nextAt] - 1e-6)
                    )
                        continue;
                } else {
                    preds.set(key, [cur]);
                    (buckets[nextCost] ??= []).push(next);
                }

                seen[nextAt] = nextCost;
                length[nextAt] = nextLength;
                through[nextAt] = nextThrough;
                parent.set(key, cur);

                if (free) cost.set(key, nextCost);
            }
        }
    }

    return { cost, parent, preds };
}
