import { shapeCells } from './shape';

import { DEFAULT_ART } from '@/lib/constants/map-art/materials';
import { canonicalEdge } from '@/lib/utils/battle/grid/edge-keys';
import { cellKey } from '@/lib/utils/battle/grid/geometry';
import { lookFloorGrid } from '@/lib/utils/battle/look/paint';
import {
    encodeFloors,
    type FloorChunks,
} from '@/lib/utils/battle/map-art/floors';
import { emptyScene } from '@/lib/utils/battle/map-art/scene';
import {
    CHUNK_CELLS,
    CHUNK_SIDE,
    chunkKey,
} from '@/lib/utils/battle/map-storage/chunk-key';
import type { BattleMapConfig, MapLook } from '@/types/battle-grid';
import type { MapArtScene } from '@/types/battle-map';

const RING_DIRS = [
    ['n', 0, -1],
    ['e', 1, 0],
    ['s', 0, 1],
    ['w', -1, 0],
] as const;

export const DEFAULT_MAZE_LOOK: MapLook = {
    floor: DEFAULT_ART.floor,
    wall: DEFAULT_ART.wall,
};

export const MAZE_WALL_THICKNESS = 0.125;

export const lookOf = (maze: { look?: MapLook }): MapLook =>
    maze.look ?? DEFAULT_MAZE_LOOK;

export function mazeToArtScene(
    map: Pick<BattleMapConfig, 'cols' | 'rows' | 'maze'>,
    opts: { frame?: boolean } = {}
): MapArtScene {
    const { maze, cols, rows } = map;

    const scene: MapArtScene = { ...emptyScene(), hardEdges: true,
        wallThickness: MAZE_WALL_THICKNESS,
    };

    if (!maze) return scene;

    const look = lookOf(maze);

    const inside = shapeCells(maze.shape, cols, rows);

    const chunks: FloorChunks = {};

    const floorAt = lookFloorGrid(look);

    for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
            if (inside && !inside.has(cellKey({ x, y }))) {
                scene.blocked[cellKey({ x, y })] = null;
                continue;
            }

            const key = chunkKey(
                Math.floor(x / CHUNK_SIDE),
                Math.floor(y / CHUNK_SIDE)
            );

            const chunk = (chunks[key] ??= new Uint16Array(CHUNK_CELLS));

            chunk[(y % CHUNK_SIDE) * CHUNK_SIDE + (x % CHUNK_SIDE)] = floorAt(x, y);
        }
    }

    scene.floors = encodeFloors(chunks);

    for (const edge of maze.walls) scene.walls[edge] = look.wall;

    if (!opts.frame) return scene;

    for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
            if (inside && !inside.has(cellKey({ x, y }))) continue;

            for (const [dir, dx, dy] of RING_DIRS) {
                const nx = x + dx;

                const ny = y + dy;

                const open =
                    nx >= 0 &&
                    ny >= 0 &&
                    nx < cols &&
                    ny < rows &&
                    (!inside || inside.has(cellKey({ x: nx, y: ny })));

                if (!open)
                    scene.walls[canonicalEdge('square', { x, y }, dir)] = look.wall;
            }
        }
    }

    return scene;
}
