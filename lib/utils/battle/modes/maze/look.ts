import { shapeCells } from './shape';

import { DEFAULT_ART } from '@/lib/constants/map-art/materials';
import { canonicalEdge } from '@/lib/utils/battle/grid/edge-keys';
import { cellKey } from '@/lib/utils/battle/grid/geometry';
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
import type { BattleMapConfig, MazeLook } from '@/types/battle-grid';
import type { MapArtScene } from '@/types/battle-map';

const RING_DIRS = [
    ['n', 0, -1],
    ['e', 1, 0],
    ['s', 0, 1],
    ['w', -1, 0],
] as const;

export const DEFAULT_MAZE_LOOK: MazeLook = {
    floor: DEFAULT_ART.floor,
    wall: DEFAULT_ART.wall,
};

export const lookOf = (maze: { look?: MazeLook }): MazeLook =>
    maze.look ?? DEFAULT_MAZE_LOOK;

export function floorAt(look: MazeLook, x: number, y: number): number {
    const zones = look.zones ?? [];

    for (let i = zones.length - 1; i >= 0; i--) {
        const { rect, floor } = zones[i];

        if (
            x >= rect.x &&
            y >= rect.y &&
            x < rect.x + rect.w &&
            y < rect.y + rect.h
        )
            return floor;
    }

    return look.floor;
}

export function mazeToArtScene(
    map: Pick<BattleMapConfig, 'cols' | 'rows' | 'maze'>,
    opts: { frame?: boolean } = {}
): MapArtScene {
    const { maze, cols, rows } = map;

    const scene = emptyScene();

    if (!maze) return scene;

    const look = lookOf(maze);

    const inside = shapeCells(maze.shape, cols, rows);

    const chunks: FloorChunks = {};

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

            chunk[(y % CHUNK_SIDE) * CHUNK_SIDE + (x % CHUNK_SIDE)] = floorAt(
                look,
                x,
                y
            );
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
