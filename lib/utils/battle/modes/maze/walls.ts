import { type GridSize, inShape, type MazeGrid } from './grid';

import { cellKey, orthoNeighbors } from '@/lib/utils/battle/grid/geometry';
import {
    isEdgeCell as rectEdgeCell,
    wallSet as edgeSet,
} from '@/lib/utils/battle/grid/obstacles/walls';
import type { GridPoint, MazeConfig } from '@/types/battle/grid';

export function isEdgeCell(grid: GridSize, p: GridPoint): boolean {
    if (!grid.inside) return rectEdgeCell(grid, p);

    return (
        rectEdgeCell(grid, p) ||
        orthoNeighbors(grid, p).some((n) => !inShape(grid, n))
    );
}

export function inStartZone(
    maze: Pick<MazeConfig, 'starts'>,
    p: GridPoint
): boolean {
    return !!maze.starts?.includes(cellKey(p));
}

export function isStartCell(grid: MazeGrid, p: GridPoint): boolean {
    return grid.maze.starts?.length
        ? inStartZone(grid.maze, p)
        : isEdgeCell(grid, p);
}

export type { ParsedEdge } from '@/lib/utils/battle/grid/obstacles/walls';
export {
    allInteriorEdges,
    canStep,
    cornerOpen,
    edgeCells,
    edgeKey,
    hasWall,
    openNeighbors as mazeNeighbors,
    parseEdgeKey,
} from '@/lib/utils/battle/grid/obstacles/walls';

export function wallSet(maze: Pick<MazeConfig, 'walls'>): ReadonlySet<string> {
    return edgeSet(maze.walls);
}
