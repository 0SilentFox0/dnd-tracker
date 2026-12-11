import { mazeCells,type MazeGrid } from './grid';
import { lookFloorGrid } from './look-paint';
import { lineClear } from './vision';

import { MAZE_LIMITS } from '@/lib/constants/battle';
import { EMISSIVE_FLOOR_CODES } from '@/lib/constants/map-art/emissive-floors';
import { cellKey } from '@/lib/utils/battle/grid/geometry';
import type { CanSeeScene } from '@/lib/utils/battle/vision/can-see';
import { sightEnvOf } from '@/lib/utils/battle/vision/sight';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint, MazeConfig, MazeLight } from '@/types/battle-grid';

const EMISSIVE_COLOR = '#ff6a1f';

const EMISSIVE_INTENSITY = 0.7;

const sourceCache = new WeakMap<MazeConfig, MazeLight[]>();

/** Lamps from `look.lights` plus one auto light per sampled emissive floor cell (lava). */
export function mazeLightSources(grid: MazeGrid): MazeLight[] {
    const cached = sourceCache.get(grid.maze);

    if (cached) return cached;

    const sources = computeSources(grid);

    sourceCache.set(grid.maze, sources);

    return sources;
}

function computeSources(grid: MazeGrid): MazeLight[] {
    const { look } = grid.maze;

    const floorAt = look && lookFloorGrid(look);

    const emissive = floorAt
        ? mazeCells(grid).filter((c) => EMISSIVE_FLOOR_CODES.has(floorAt(c.x, c.y)))
        : [];

    const stride = Math.max(1, Math.ceil(emissive.length / MAZE_LIMITS.emissiveLights));

    const auto = emissive
        .filter((_, i) => i % stride === 0)
        .map((c) => ({
            x: c.x,
            y: c.y,
            radius: MAZE_LIMITS.emissiveLightRadius,
            color: EMISSIVE_COLOR,
            intensity: EMISSIVE_INTENSITY,
            flicker: 0,
        }));

    return [...(look?.lights ?? []), ...auto];
}

const litCache = new WeakMap<MazeConfig, ReadonlySet<string>>();

/** Cells reached by any static light, walls blocking; cached per maze object. */
export function mazeLitCells(grid: MazeGrid): ReadonlySet<string> {
    const cached = litCache.get(grid.maze);

    if (cached) return cached;

    const lit = new Set<string>();

    for (const l of mazeLightSources(grid)) {
        const origin: GridPoint = { x: l.x, y: l.y };

        const r = Math.ceil(l.radius);

        for (let dy = -r; dy <= r; dy++)
            for (let dx = -r; dx <= r; dx++) {
                const cell = { x: l.x + dx, y: l.y + dy };

                if (
                    dx * dx + dy * dy > l.radius * l.radius ||
                    cell.x < 0 ||
                    cell.y < 0 ||
                    cell.x >= grid.cols ||
                    cell.y >= grid.rows ||
                    lit.has(cellKey(cell))
                )
                    continue;

                if (lineClear(grid, origin, cell)) lit.add(cellKey(cell));
            }
    }

    litCache.set(grid.maze, lit);

    return lit;
}

export function mazeLitScene(
    map: BattleMapConfig | null | undefined,
    grid: MazeGrid,
    participants: BattleParticipant[]
): CanSeeScene {
    const lit = mazeLitCells(grid);

    return {
        ...sightEnvOf(map, participants),
        staticLit: (c) => lit.has(cellKey(c)),
    };
}
