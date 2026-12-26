import { ParticipantSide } from '@/lib/constants/battle';
import { cellKey, inBounds, samePoint } from '@/lib/utils/battle/grid/geometry';
import { occupiedBy } from '@/lib/utils/battle/grid/occupancy';
import { inwardFacing } from '@/lib/utils/battle/modes/maze/direction';
import type { MazeGrid } from '@/lib/utils/battle/modes/maze/grid';
import { MAZE_TEXTS } from '@/lib/utils/battle/modes/maze/texts';
import { isStartCell } from '@/lib/utils/battle/modes/maze/walls';
import type { BattleParticipant } from '@/types/battle';
import type { GridPoint } from '@/types/battle/grid';

export interface MazePlacementArgs {
    participants: BattleParticipant[];
    mover: BattleParticipant;
    to: GridPoint;
}

const ERROR = MAZE_TEXTS.placement;

const isHeroSide = (p: BattleParticipant) =>
    p.basicInfo.side === ParticipantSide.ALLY;

export function mazePlacementError(
    grid: MazeGrid,
    { participants, mover, to }: MazePlacementArgs
): string | null {
    if (!inBounds(grid, to)) return ERROR.outside;

    const { exit, moved } = grid.maze;

    if (exit && samePoint(exit, to)) return ERROR.exit;

    const taken = occupiedBy(
        participants,
        (p) => p.basicInfo.id !== mover.basicInfo.id,
        'square'
    );

    if (taken.has(cellKey(to))) return ERROR.taken;

    const { starts = [] } = grid.maze;

    const zoneFull = starts.length > 0 && starts.every((key) => taken.has(key));

    if (isHeroSide(mover) && !moved && !isStartCell(grid, to) && !zoneFull)
        return ERROR.edge;

    return null;
}

export function placeInMaze(
    grid: MazeGrid,
    mover: BattleParticipant,
    to: GridPoint
): BattleParticipant {
    const facing =
        isHeroSide(mover) && !grid.maze.moved
            ? inwardFacing(grid, to)
            : mover.battleData.facing;

    return {
        ...mover,
        battleData: {
            ...mover.battleData,
            position: to,
            ...(facing && { facing }),
        },
    };
}
