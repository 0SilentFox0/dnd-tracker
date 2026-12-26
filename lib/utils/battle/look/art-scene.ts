import { isOverlayLook, mapLookOf } from './map-look';
import { lookFloorGrid } from './paint';

import { LOOK_WALL_THICKNESS } from '@/lib/constants/battle';
import { cellKey } from '@/lib/utils/battle/grid/geometry';
import { canonicalEdge } from '@/lib/utils/battle/grid/obstacles/edge-keys';
import { encodeFloors, type FloorChunks } from '@/lib/utils/battle/map-art/floors';
import { emptyScene } from '@/lib/utils/battle/map-art/scene';
import { CHUNK_CELLS, CHUNK_SIDE, chunkKey } from '@/lib/utils/battle/map-storage/chunk-key';
import { modeWalls } from '@/lib/utils/battle/modes/engine';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { MapArtScene } from '@/types/maps/battle-map';

const RING_DIRS = [
    ['n', 0, -1],
    ['e', 1, 0],
    ['s', 0, 1],
    ['w', -1, 0],
] as const;

type ArtSceneMap = Pick<BattleMapConfig, 'cols' | 'rows' | 'maze' | 'look' | 'walls' | 'blocked'>;

/** Closed doors are left out on purpose: `DoorsLayer` draws them. */
export function mapToArtScene(
    map: ArtSceneMap,
    opts: { frame?: boolean; inside?: ReadonlySet<string> } = {}
): MapArtScene {
    const look = mapLookOf(map);

    if (!look) return emptyScene();

    const { cols, rows } = map;

    const { inside } = opts;

    const scene: MapArtScene = {
        ...emptyScene(),
        hardEdges: true,
        ...(look.wall && { wallThickness: LOOK_WALL_THICKNESS }),
    };

    const chunks: FloorChunks = {};

    const floorAt = lookFloorGrid(look);

    const overlay = isOverlayLook(look);

    const blocked = new Set(map.blocked);

    for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
            const cell = cellKey({ x, y });

            const code = floorAt(x, y);

            // an unpainted cell of an overlay keeps what the map picture shows there
            if (inside && !inside.has(cell)) {
                if (!overlay || code) scene.blocked[cell] = null;

                continue;
            }

            if (code && blocked.has(cell)) scene.blocked[cell] = null;

            const key = chunkKey(Math.floor(x / CHUNK_SIDE), Math.floor(y / CHUNK_SIDE));

            const chunk = (chunks[key] ??= new Uint16Array(CHUNK_CELLS));

            chunk[(y % CHUNK_SIDE) * CHUNK_SIDE + (x % CHUNK_SIDE)] = code;
        }
    }

    scene.floors = encodeFloors(chunks);

    if (!look.wall) return scene;

    for (const edge of map.walls ?? []) scene.walls[edge] = look.wall;

    for (const edge of modeWalls(map as BattleMapConfig)) scene.walls[edge] = look.wall;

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

                if (!open) scene.walls[canonicalEdge('square', { x, y }, dir)] = look.wall;
            }
        }
    }

    return scene;
}
