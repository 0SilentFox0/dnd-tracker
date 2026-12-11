import { type GridSize, inShape } from './grid';

import { orthoNeighbors } from '@/lib/utils/battle/grid/geometry';
import {
    isEdgeCell as rectEdgeCell,
    wallSet as edgeSet,
} from '@/lib/utils/battle/grid/walls';
import type { GridPoint, MazeConfig } from '@/types/battle-grid';

export function isEdgeCell(grid: GridSize, p: GridPoint): boolean {
    if (!grid.inside) return rectEdgeCell(grid, p);

    return (
        rectEdgeCell(grid, p) ||
        orthoNeighbors(grid, p).some((n) => !inShape(grid, n))
    );
}

export type { ParsedEdge } from '@/lib/utils/battle/grid/walls';
export {
    allInteriorEdges,
    canStep,
    cornerOpen,
    edgeCells,
    edgeKey,
    hasWall,
    openNeighbors as mazeNeighbors,
    parseEdgeKey,
} from '@/lib/utils/battle/grid/walls';

export function wallSet(maze: Pick<MazeConfig, 'walls'>): ReadonlySet<string> {
    return edgeSet(maze.walls);
}
