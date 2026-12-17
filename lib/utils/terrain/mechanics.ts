import { getMaterial } from '@/lib/constants/terrain';
import { type DerivedMechanics,deriveMechanics } from '@/lib/utils/battle/map-art/derive';
import { emptyScene as emptyArtScene } from '@/lib/utils/battle/map-art/scene';
import { dominantMaterial } from '@/lib/utils/terrain/mask/coverage';
import type { TerrainCell } from '@/types/battle-grid';
import type { TerrainScene } from '@/types/terrain';

export interface DeriveTerrainInput {
    scene: TerrainScene;
    coverage: Float32Array;
    prevTerrain?: Record<string, TerrainCell>;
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
    const { scene, coverage, prevTerrain } = input;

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

    const artScene = {
        ...emptyArtScene(),
        walls: battle.walls,
        openings: battle.openings,
        lights: battle.lights,
        ambient: battle.ambient,
    };

    const derived = deriveMechanics(artScene, { cols, rows, gridType: 'square' });

    return {
        ...derived,
        blocked: sorted(new Set([...derived.blocked, ...blocked])),
        sightBlocked: sorted(new Set([...derived.sightBlocked, ...sight])),
        terrain,
    };
}
