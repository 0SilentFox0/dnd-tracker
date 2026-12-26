import { generateMaze } from './generate';
import { mulberry32, type Rng, shuffled } from './rng';
import { blockedWithShape, shapeCells } from './shape';

import { MAZE_LIGHT_PRESETS, MAZE_LIMITS } from '@/lib/constants/battle';
import { cellKey } from '@/lib/utils/battle/grid/geometry';
import { mazeCells, type MazeGrid } from '@/lib/utils/battle/modes/maze/grid';
import { isStartCell } from '@/lib/utils/battle/modes/maze/walls';
import { clamp } from '@/lib/utils/common/clamp';
import type {
    BattleMapConfig,
    GridPoint,
    MapLight,
    MapLook,
    MazeConfig,
    MazeDifficulty,
    MazeShape,
} from '@/types/battle/grid';

export interface MazeSetupInput {
    size: number;
    shape: MazeShape;
    difficulty: MazeDifficulty;
    teleportPairs: number;
    fogPatches: number;
    look: MapLook;
    lamps: { preset: keyof typeof MAZE_LIGHT_PRESETS; count: number };
    placeAll?: boolean;
}

const lampCount = (count: number) => clamp(count, 0, MAZE_LIMITS.lookLights);

/** Lamps on random interior cells (the start zone holds the heroes); deterministic per seed. */
export function scatterMazeLights(
    grid: MazeGrid,
    preset: keyof typeof MAZE_LIGHT_PRESETS,
    count: number,
    rnd: Rng
): MapLight[] {
    const cells = mazeCells(grid).filter((p) => !isStartCell(grid, p));

    const pool = shuffled(rnd, cells.length ? cells : mazeCells(grid));

    const taken = new Set<string>();

    return pool.slice(0, lampCount(count)).flatMap((p: GridPoint) =>
        taken.has(cellKey(p))
            ? []
            : (taken.add(cellKey(p)), [{ ...MAZE_LIGHT_PRESETS[preset], ...p }])
    );
}

export function mazeSetupMap(
    map: BattleMapConfig,
    input: MazeSetupInput,
    seed: number
): BattleMapConfig | { error: string } {
    const { size, shape } = input;

    const generated = generateMaze({
        grid: { cols: size, rows: size },
        shape,
        difficulty: input.difficulty,
        teleportPairs: input.teleportPairs,
        fogPatches: input.fogPatches,
        exit: null,
        positions: [],
        starts: [],
        seed,
    });

    if ('error' in generated) return generated;

    const inside = shapeCells(shape, size, size);

    const grid: MazeGrid = {
        cols: size,
        rows: size,
        ...(inside ? { inside } : {}),
        maze: generated,
    };

    const lights = scatterMazeLights(
        grid,
        input.lamps.preset,
        input.lamps.count,
        mulberry32(seed ^ 0x9e3779b9)
    );

    const maze: MazeConfig = {
        ...generated,
        look: { ...input.look, lights, paint: undefined, zones: [] },
        ...(input.placeAll && { placeAll: true }),
    };

    return {
        ...map,
        background: null,
        plainGrid: true,
        cols: size,
        rows: size,
        blocked: blockedWithShape({ cols: size, rows: size }, shape),
        maze,
    };
}
