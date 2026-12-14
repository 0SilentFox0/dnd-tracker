import {
    blockedSet,
    cellKey,
    footprint,
    impassableSet,
    inBounds,
} from '@/lib/utils/battle/grid';
import type { BattleMapConfig, GridPoint } from '@/types/battle-grid';

export function startCellError(
    map: Pick<
        BattleMapConfig,
        'cols' | 'rows' | 'gridType' | 'terrain' | 'blocked'
    >,
    arg: {
        size: number;
        to: GridPoint;
        taken: ReadonlySet<string>;
        blocked?: ReadonlySet<string>;
    }
): 'outside' | 'blocked' | 'taken' | null {
    const cells = footprint(arg.to, arg.size, map.gridType ?? 'square');

    if (cells.some((c) => !inBounds(map, c))) return 'outside';

    const impassable = arg.blocked ?? impassableSet(map);

    const voided = blockedSet(map);

    if (cells.some((c) => impassable.has(cellKey(c)) || voided.has(cellKey(c))))
        return 'blocked';

    if (cells.some((c) => arg.taken.has(cellKey(c)))) return 'taken';

    return null;
}
