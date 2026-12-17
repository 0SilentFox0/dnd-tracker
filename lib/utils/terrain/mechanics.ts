import { getMaterial, STAMP_BLOCKING, STAMP_CATALOG } from '@/lib/constants/terrain';
import { cellAtUnitPoint, mapSize } from '@/lib/utils/battle/grid/layout';
import { type DerivedMechanics,deriveMechanics } from '@/lib/utils/battle/map-art/derive';
import { emptyScene as emptyArtScene } from '@/lib/utils/battle/map-art/scene';
import { dominantMaterial } from '@/lib/utils/terrain/mask/coverage';
import type { GridKind, TerrainCell } from '@/types/battle-grid';
import type { TerrainScene } from '@/types/terrain';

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

    const cellPx = scene.size.w / cols;

    const hex = grid === 'hex';

    const unit = mapSize({ cols, rows }, grid);

    for (const stamp of scene.stamps) {
        const flags = STAMP_BLOCKING[stamp.t];

        const cat = STAMP_CATALOG[scene.style][stamp.t];

        if (!flags || !cat) continue;

        if (hex) {
            const cell = cellAtUnitPoint(
                { x: (stamp.x / scene.size.w) * unit.width, y: (stamp.y / scene.size.h) * unit.height },
                'hex'
            );

            if (cell.x >= 0 && cell.y >= 0 && cell.x < cols && cell.y < rows) {
                blocked.add(`${cell.x}:${cell.y}`);

                if (flags.sight) sight.add(`${cell.x}:${cell.y}`);
            }

            continue;
        }

        const radius = (cat.footprint * cat.baseScale * stamp.s * cellPx) / 2;

        const cx = Math.floor(stamp.x / cellPx);

        const cy = Math.floor(stamp.y / cellPx);

        for (let row = Math.max(0, Math.floor((stamp.y - radius) / cellPx)); row <= Math.min(rows - 1, Math.floor((stamp.y + radius) / cellPx)); row++)
            for (let col = Math.max(0, Math.floor((stamp.x - radius) / cellPx)); col <= Math.min(cols - 1, Math.floor((stamp.x + radius) / cellPx)); col++) {
                const inside =
                    (col === cx && row === cy) ||
                    Math.hypot((col + 0.5) * cellPx - stamp.x, (row + 0.5) * cellPx - stamp.y) < radius;

                if (!inside) continue;

                blocked.add(`${col}:${row}`);

                if (flags.sight) sight.add(`${col}:${row}`);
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
