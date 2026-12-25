import { mazeGridOf } from './grid';
import { partyCellsOf } from './view';

import { cellKey } from '@/lib/utils/battle/grid/geometry';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapConfig,
    GridPoint,
    MazeConfig,
} from '@/types/battle-grid';

/** What a player may know of the maze: the exit and the teleports in sight of the party, no pairs */
export function mazeForPlayer(
    map: BattleMapConfig,
    config: MazeConfig,
    participants: BattleParticipant[],
    userIds: readonly (string | null)[]
): MazeConfig {
    const { exit, teleports, ...open } = config;

    const grid = mazeGridOf(map);

    const cells = grid && partyCellsOf(grid, participants, userIds);

    const inSight = (at: GridPoint) => !!cells?.has(cellKey(at));

    const seen = exit && inSight(exit) ? exit : null;

    return {
        ...open,
        exit: seen,
        exitUnseen: !!exit && !seen,
        teleports: [],
        runes: teleports.flat().filter(inSight),
    };
}
