import { getMaterial, STAMP_BLOCKING, STAMP_CATALOG } from '@/lib/constants/terrain';
import { cellKey } from '@/lib/utils/battle/grid/geometry';
import { cellAtUnitPoint, cellCenter, gridMetrics, mapSize } from '@/lib/utils/battle/grid/layout';
import { type DerivedMechanics, deriveMechanics } from '@/lib/utils/battle/map-art/derive';
import { emptyScene as emptyArtScene } from '@/lib/utils/battle/map-art/scene';
import { dominantMaterial } from '@/lib/utils/terrain/mask/coverage';
import { paintedBox } from '@/lib/utils/terrain/stamp-box';
import type { GridKind, TerrainCell } from '@/types/battle/grid';
import type { TerrainScene, TerrainStamp } from '@/types/maps/terrain';

export interface DeriveTerrainInput {
    scene: TerrainScene;
    coverage: Float32Array;
    prevTerrain?: Record<string, TerrainCell>;
    grid?: GridKind;
}

export type DerivedTerrainMechanics = DerivedMechanics & {
    terrain: Record<string, TerrainCell>;
};

const sorted = (keys: Iterable<string>): string[] =>
    [...keys].sort((a, b) => a.localeCompare(b));

function cellFor(
    flags: NonNullable<ReturnType<typeof getMaterial>['battle']>
): TerrainCell | null {
    const { damage, difficult, obscured, cover } = flags;

    if (!damage && !difficult && !obscured && !cover) return null;

    const extras = {
        ...(difficult && { difficult: true as const }),
        ...(obscured && { obscured: true as const }),
        ...(cover && { cover }),
    };

    if (damage) return { kind: 'hazard', damage, origin: 'art', ...extras };

    if (difficult) return { kind: 'difficult', origin: 'art', ...extras };

    return { kind: 'feature', origin: 'art', ...extras };
}

/** Cells under the middle of the picture of a stamp: an oval inside it, no wider than the footprint of its kind. */
function cellsUnder(scene: TerrainScene, stamp: TerrainStamp, { cols, rows, grid }: { cols: number; rows: number; grid: GridKind }): string[] {
    const box = paintedBox(scene, stamp);

    const cat = STAMP_CATALOG[scene.style][stamp.t];

    if (!box || !cat) return [];

    const { width, height } = mapSize({ cols, rows }, grid);

    const [kx, ky] = [scene.size.w / width, scene.size.h / height];

    // the footprint is a share of the long side, for a stamp of the base scale
    const footprint = (cat.footprint * Math.max(scene.size.w, scene.size.h) * stamp.s) / cat.baseScale;

    const [a, b] = [Math.min(box.w, footprint) / 2, Math.min(box.h, footprint) / 2];

    const home = cellAtUnitPoint({ x: box.x / kx, y: box.y / ky }, grid);

    const { colStep, rowStep } = gridMetrics(grid);

    const reach = Math.ceil(Math.max(a, b) / Math.min(colStep * kx, rowStep * ky)) + 1;

    const [cos, sin] = [Math.cos(stamp.r), Math.sin(stamp.r)];

    const out: string[] = [];

    for (let y = Math.max(0, home.y - reach); y <= Math.min(rows - 1, home.y + reach); y++)
        for (let x = Math.max(0, home.x - reach); x <= Math.min(cols - 1, home.x + reach); x++) {
            const c = cellCenter({ x, y }, grid);

            const [dx, dy] = [c.x * kx - box.x, c.y * ky - box.y];

            const inside = ((dx * cos + dy * sin) / a) ** 2 + ((dy * cos - dx * sin) / b) ** 2 < 1;

            if (inside || (x === home.x && y === home.y)) out.push(cellKey({ x, y }));
        }

    return out;
}

export function deriveTerrainMechanics(
    input: DeriveTerrainInput
): DerivedTerrainMechanics {
    const { scene, coverage, prevTerrain, grid = 'square' } = input;

    const battle = scene.battle;

    if (!battle) throw new Error('deriveTerrainMechanics needs a battle scene');

    const { cols, rows } = battle;

    const count = scene.materials.length;

    const terrain: Record<string, TerrainCell> = {};

    if (prevTerrain)
        for (const [k, c] of Object.entries(prevTerrain))
            if (c.origin !== 'art') terrain[k] = c;

    const blocked = new Set<string>();

    const sight = new Set<string>();

    for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
            const key = `${col}:${row}`;

            const override = battle.cellOverrides[key];

            if (override === 'none') continue;

            const dom = dominantMaterial(coverage, row * cols + col, count);

            const id = override ?? (dom === null ? scene.base : scene.materials[dom]);

            const flags = getMaterial(id).battle;

            if (!flags) continue;

            if (flags.blocks) blocked.add(key);

            if (flags.blocksSight) sight.add(key);

            if (key in terrain) continue;

            const cell = cellFor(flags);

            if (cell) terrain[key] = cell;
        }
    }

    for (const stamp of scene.stamps) {
        const flags = STAMP_BLOCKING[stamp.t];

        if (!flags) continue;

        for (const key of cellsUnder(scene, stamp, { cols, rows, grid })) {
            if (key in battle.cellOverrides) continue;

            blocked.add(key);

            if (flags.sight) sight.add(key);
        }
    }

    const artScene = {
        ...emptyArtScene(),
        walls: battle.walls,
        openings: battle.openings,
        lights: battle.lights,
        ambient: battle.ambient,
    };

    const derived = deriveMechanics(artScene, { cols, rows, gridType: grid });

    return {
        ...derived,
        blocked: sorted(new Set([...derived.blocked, ...blocked])),
        sightBlocked: sorted(new Set([...derived.sightBlocked, ...sight])),
        terrain,
    };
}
