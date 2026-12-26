import { pathTo } from './path';

import {
    cellDistance,
    gridOf,
    samePoint,
} from '@/lib/utils/battle/grid/geometry';
import { tokenBox } from '@/lib/utils/battle/grid/layout';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

export interface RoutePoint {
    cx: number;
    cy: number;
}

/** Cells one update may search for all its glides together; a token whose way is not found within its share slides straight. */
const SEARCH_CELLS = 1200;

const DETOUR = 24;

export function moveRoutes(
    map: BattleMapConfig,
    prev: readonly BattleParticipant[],
    next: readonly BattleParticipant[]
): Map<string, RoutePoint[]> {
    const routes = new Map<string, RoutePoint[]>();

    const grid = gridOf(map);

    const before = new Map(prev.map((p) => [p.basicInfo.id, p]));

    const moves = next.flatMap((p) => {
        const old = before.get(p.basicInfo.id);

        const from = old?.battleData.position;

        const to = p.battleData.position;

        return old && from && to && !samePoint(from, to)
            ? [{ p, old, from, to }]
            : [];
    });

    const maxCells = Math.ceil(SEARCH_CELLS / Math.max(1, moves.length));

    for (const { p, old, from, to } of moves) {
        const budget = 2 * cellDistance(from, to, grid) + DETOUR;

        const cells = pathTo(map, [...prev], old, to, budget, maxCells) ?? [to];

        const points = [from, ...cells].flatMap((anchor) => {
            const box = tokenBox(
                {
                    ...p,
                    battleData: { ...p.battleData, position: anchor },
                },
                grid
            );

            return box ? [{ cx: box.cx, cy: box.cy }] : [];
        });

        if (points.length > 1) routes.set(p.basicInfo.id, points);
    }

    return routes;
}
