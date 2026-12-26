import { WORLD_MAP_MAX_EDGE_PX, WORLD_MAP_MAX_PIXELS } from '@/lib/constants/campaign/world';
import { BAKE, bakeCellPx, bakePixelSize } from '@/lib/utils/battle/map-art/bake-size';
import type { TerrainMode } from '@/types/maps/terrain';

export interface BakeStep {
    w: number;
    h: number;
}

const WORLD_EDGES = [WORLD_MAP_MAX_EDGE_PX, 3072, 2048];

const BATTLE_STEP_RATIO = 0.75;

function fitWorld(size: BakeStep, edge: number): BakeStep {
    const longest = Math.max(size.w, size.h);

    const scale = Math.min(edge / longest, Math.sqrt(WORLD_MAP_MAX_PIXELS / (size.w * size.h)));

    let w = Math.max(1, Math.round(size.w * scale));

    let h = Math.max(1, Math.round(size.h * scale));

    while (w * h > WORLD_MAP_MAX_PIXELS) {
        if (w >= h) w -= 1;
        else h -= 1;
    }

    return { w, h };
}

function battleSteps(cols: number, rows: number): BakeStep[] {
    const map = { cols, rows, gridType: 'square' as const };

    const steps: BakeStep[] = [];

    let cellPx = bakeCellPx(map);

    for (;;) {
        const { width, height } = bakePixelSize(map, cellPx);

        steps.push({ w: width, h: height });

        if (cellPx <= BAKE.minCellPx) break;

        cellPx = Math.max(BAKE.minCellPx, Math.floor(cellPx * BATTLE_STEP_RATIO));
    }

    return steps;
}

export function bakeSteps(
    mode: TerrainMode,
    size: BakeStep,
    battle?: { cols: number; rows: number },
): BakeStep[] {
    if (mode === 'battle') {
        if (!battle) throw new Error('bakeSteps: battle mode needs cols and rows');

        return battleSteps(battle.cols, battle.rows);
    }

    const steps: BakeStep[] = [];

    for (const edge of WORLD_EDGES) {
        const step = fitWorld(size, edge);

        const prev = steps[steps.length - 1];

        if (!prev || step.w < prev.w || step.h < prev.h) steps.push(step);
    }

    return steps;
}
