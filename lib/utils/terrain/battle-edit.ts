import { MAP_LIMITS } from '@/lib/constants/battle/map-limits';
import { MAP_ART_LIMITS } from '@/lib/constants/map-art/limits';
import { DEFAULT_ART } from '@/lib/constants/map-art/materials';
import { cellKey, cellLine } from '@/lib/utils/battle/grid/geometry';
import { cellAtUnitPoint, cellCenter, mapSize, UNIT } from '@/lib/utils/battle/grid/layout';
import { edgeCellsOf, edgeSegment, edgesOfCell } from '@/lib/utils/battle/grid/obstacles/edge-keys';
import { connectedEdgePath, edgesBetween } from '@/lib/utils/battle/grid/obstacles/edge-path';
import { distToSegment } from '@/lib/utils/common/geometry/segment';
import type { GridKind, GridPoint } from '@/types/battle/grid';
import type { MaterialId, TerrainBattle, TerrainScene } from '@/types/maps/terrain';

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

/** The connected line of edges of a drag that came to `path` and went on from one point to the next. */
export function wallPathOn(g: BattleGeometry, path: readonly string[], from: Pt, to: Pt): string[] {
    // finer than a hand needs: near the middle of a cell the line jumps from one side of it to the other
    const step = g.size.w / g.cols / 20;

    return connectedEdgePath(g.grid, [...path, ...edgesBetween(from, to, step, (x, y) => edgeAtPoint(g, { x, y }))]);
}

/** Cells on the way from one point to the next; the way itself may lead outside the map. */
export function cellsOnWay(g: BattleGeometry, from: Pt, to: Pt): GridPoint[] {
    const [a, b] = [from, to].map((p) => cellAtUnitPoint(toUnit(g, p), g.grid));

    return cellLine(a, b, g.grid).filter((c) => inBounds(g, c));
}

export function withWalls(
    battle: TerrainBattle,
    keys: readonly string[],
    mode: 'add' | 'remove',
    material: string = DEFAULT_ART.wall
): TerrainBattle {
    const changed = keys.filter((key) => key in battle.walls === (mode === 'remove'));

    if (changed.length === 0) return battle;

    if (mode === 'add')
        return { ...battle, walls: { ...battle.walls, ...Object.fromEntries(changed.map((key) => [key, material])) } };

    const walls = { ...battle.walls };

    const openings = { ...battle.openings };

    for (const key of changed) {
        delete walls[key];
        delete openings[key];
    }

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

/** `null` removes the override so the cells follow the masks again. */
export function withCellOverrides(
    battle: TerrainBattle,
    cells: readonly GridPoint[],
    value: CellOverride | null
): TerrainBattle {
    const keys = cells.map(cellKey).filter((key) => (battle.cellOverrides[key] ?? null) !== value);

    if (keys.length === 0) return battle;

    const cellOverrides = { ...battle.cellOverrides };

    for (const key of keys) {
        if (value === null) delete cellOverrides[key];
        else cellOverrides[key] = value;
    }

    return { ...battle, cellOverrides };
}
