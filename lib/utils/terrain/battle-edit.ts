import { DEFAULT_ART } from '@/lib/constants/map-art/materials';
import { edgeCellsOf, edgeSegment, edgesOfCell } from '@/lib/utils/battle/grid/edge-keys';
import { cellKey } from '@/lib/utils/battle/grid/geometry';
import { cellAtUnitPoint, cellCenter, mapSize, UNIT } from '@/lib/utils/battle/grid/layout';
import { clamp } from '@/lib/utils/common/clamp';
import type { GridKind, GridPoint } from '@/types/battle-grid';
import type { MaterialId, TerrainBattle, TerrainScene } from '@/types/terrain';

export const MAX_LIGHTS = 64;

export type CellOverride = MaterialId | 'none';

export interface BattleGeometry {
    cols: number;
    rows: number;
    grid: GridKind;
    size: { w: number; h: number };
}

type Pt = { x: number; y: number };

export function geometryOf(scene: TerrainScene, grid: GridKind): BattleGeometry | null {
    const { battle } = scene;

    return battle ? { cols: battle.cols, rows: battle.rows, grid, size: scene.size } : null;
}

function toUnit(g: BattleGeometry, p: Pt): Pt {
    const unit = mapSize({ cols: g.cols, rows: g.rows }, g.grid);

    return { x: (p.x / g.size.w) * unit.width, y: (p.y / g.size.h) * unit.height };
}

const inBounds = (g: BattleGeometry, c: GridPoint) =>
    c.x >= 0 && c.y >= 0 && c.x < g.cols && c.y < g.rows;

export function cellAtPoint(g: BattleGeometry, p: Pt): GridPoint | null {
    const cell = cellAtUnitPoint(toUnit(g, p), g.grid);

    return inBounds(g, cell) ? cell : null;
}

function distToSegment(p: Pt, [a, b]: [Pt, Pt]): number {
    const dx = b.x - a.x;

    const dy = b.y - a.y;

    const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);

    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

export function edgeAtPoint(g: BattleGeometry, p: Pt): string | null {
    const u = toUnit(g, p);

    const cell = cellAtUnitPoint(u, g.grid);

    let best: { key: string; d: number } | null = null;

    for (const key of edgesOfCell(g.grid, cell)) {
        if (!edgeCellsOf(g.grid, key).some((c) => inBounds(g, c))) continue;

        const d = distToSegment(u, edgeSegment(g.grid, key));

        if (!best || d < best.d) best = { key, d };
    }

    return best?.key ?? null;
}

export function withWall(
    battle: TerrainBattle,
    key: string,
    mode: 'add' | 'remove',
    material: string = DEFAULT_ART.wall
): TerrainBattle {
    if (mode === 'add') {
        return key in battle.walls ? battle : { ...battle, walls: { ...battle.walls, [key]: material } };
    }

    if (!(key in battle.walls)) return battle;

    const { [key]: _wall, ...walls } = battle.walls;

    const { [key]: _opening, ...openings } = battle.openings;

    return { ...battle, walls, openings };
}

export function withDoorToggled(battle: TerrainBattle, key: string): TerrainBattle {
    if (!(key in battle.walls)) return battle;

    if (key in battle.openings) {
        const { [key]: _gone, ...openings } = battle.openings;

        return { ...battle, openings };
    }

    return {
        ...battle,
        openings: { ...battle.openings, [key]: { kind: 'door', material: DEFAULT_ART.door } },
    };
}

export function withLightToggled(
    battle: TerrainBattle,
    g: BattleGeometry,
    cell: GridPoint,
    id: string
): TerrainBattle {
    const at = cellCenter(cell, g.grid);

    const near = battle.lights.find((l) => Math.hypot(l.x - at.x, l.y - at.y) < UNIT / 2);

    if (near) return { ...battle, lights: battle.lights.filter((l) => l !== near) };

    if (battle.lights.length >= MAX_LIGHTS) return battle;

    return {
        ...battle,
        lights: [
            ...battle.lights,
            { id, x: at.x, y: at.y, radius: UNIT * 4, color: '#ffb347', intensity: 0.8 },
        ],
    };
}

/** `null` removes the override so the cell follows the masks again. */
export function withCellOverride(
    battle: TerrainBattle,
    cell: GridPoint,
    value: CellOverride | null
): TerrainBattle {
    const key = cellKey(cell);

    if (value === null) {
        if (!(key in battle.cellOverrides)) return battle;

        const { [key]: _gone, ...cellOverrides } = battle.cellOverrides;

        return { ...battle, cellOverrides };
    }

    return { ...battle, cellOverrides: { ...battle.cellOverrides, [key]: value } };
}
