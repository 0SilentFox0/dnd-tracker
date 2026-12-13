import { edited, type OpHandler } from './maze-op-types';

import { assertLookInMap } from '@/lib/server/battles/look-validate';
import { MAZE_TEXTS } from '@/lib/utils/battle/modes/maze/texts';
import type { MazeConfig } from '@/types/battle-grid';

export const look: OpHandler<'look'> = (ctx, { map, grid }, body) => {
    assertLookInMap(map, body.look, MAZE_TEXTS.zoneOutside);

    const maze: MazeConfig = { ...grid.maze, look: body.look ?? undefined };

    if (!body.look) delete maze.look;

    return edited(ctx, map, maze);
};
