import { MAP_ART_LIMITS } from '@/lib/constants/map-art/limits';
import { DEFAULT_ART } from '@/lib/constants/map-art/materials';
import { MAP_LIMITS } from '@/lib/constants/map-limits';
import { edgeCellsOf, edgeSegment, edgesOfCell } from '@/lib/utils/battle/grid/edge-keys';
import { cellKey } from '@/lib/utils/battle/grid/geometry';
import { cellAtUnitPoint, cellCenter, mapSize, UNIT } from '@/lib/utils/battle/grid/layout';
import { distToSegment } from '@/lib/utils/common/segment';
import type { GridKind, GridPoint } from '@/types/battle-grid';
import type { MaterialId, TerrainBattle, TerrainScene } from '@/types/terrain';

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

/** Null on the border of the map: a battle map holds walls between two cells of its own only. */
export function edgeAtPoint(g: BattleGeometry, p: Pt): string | null {
    const u = toUnit(g, p);

    const cell = cellAtUnitPoint(u, g.grid);

    let best: { key: string; d: number } | null = null;

    for (const key of edgesOfCell(g.grid, cell)) {
        if (!edgeCellsOf(g.grid, key).some((c) => inBounds(g, c))) continue;

        const [a, b] = edgeSegment(g.grid, key);

        const d = distToSegment(u.x, u.y, a.x, a.y, b.x, b.y);

        if (!best || d < best.d) best = { key, d };
    }

    return best && edgeCellsOf(g.grid, best.key).every((c) => inBounds(g, c)) ? best.key : null;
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

    const doors = Object.values(battle.openings).filter((o) => o.kind === 'door');

    if (doors.length >= MAP_LIMITS.doorsMax) return battle;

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

    if (battle.lights.length >= MAP_ART_LIMITS.lights) return battle;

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

    if (battle.cellOverrides[key] === value) return battle;

    return { ...battle, cellOverrides: { ...battle.cellOverrides, [key]: value } };
}
