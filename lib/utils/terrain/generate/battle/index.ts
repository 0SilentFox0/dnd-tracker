import { randomBattleParams } from './params';
import { CELL_PX, rasterizeCells } from './rasterize';

import { LEGACY_FLOOR_TO_MATERIAL } from '@/lib/constants/terrain/materials/battle';
import { cellKey,parseCellKey } from '@/lib/utils/battle/grid/geometry';
import { hexNeighbors } from '@/lib/utils/battle/grid/hex';
import { cellAtUnitPoint, mapSize, UNIT } from '@/lib/utils/battle/grid/layout';
import { BIOMES } from '@/lib/utils/battle/map-art/generate/biomes';
import { createDraft } from '@/lib/utils/battle/map-art/generate/draft';
import { floorCodes } from '@/lib/utils/battle/map-art/generate/floor-codes';
import { generateOpenMap } from '@/lib/utils/battle/map-art/generate/generate';
import { makeNoise } from '@/lib/utils/battle/map-art/generate/noise';
import { passableComponents } from '@/lib/utils/battle/map-art/generate/passes/connectivity';
import type { GenBiome, GenParams } from '@/lib/utils/battle/map-art/generate/types';
import { validateGenParams } from '@/lib/utils/battle/map-art/generate/validate';
import { stampCells } from '@/lib/utils/battle/map-art/stamp-cells';
import { battleCoverage } from '@/lib/utils/terrain/battle-coverage';
import { cellMaterials, fromMapArtScene } from '@/lib/utils/terrain/convert/from-map-art';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import { deriveTerrainMechanics } from '@/lib/utils/terrain/mechanics';
import type { GridKind } from '@/types/battle-grid';
import type { MapArtScene } from '@/types/battle-map';
import type { MaterialId, TerrainScene } from '@/types/terrain';

export { type BattleParams, randomBattleParams, varietyFor } from './params';

export const MAX_ATTEMPTS = 8;

const MAX_MATERIALS = 16;

const MAX_BLOCKED_SHARE = 0.45;

const RELIEF_CUT = 0.62;

export interface GenerateBattleInput {
    seed: number;
    cols: number;
    rows: number;
    biome: GenBiome;
    grid: GridKind;
    /** the user's own water/road/site/density/time choices override the random ones */
    params?: Partial<Pick<GenParams, 'site' | 'water' | 'road' | 'density' | 'timeOfDay'>>;
}

export interface GeneratedBattle {
    scene: TerrainScene;
    masks: MaskSet;
    attempts: number;
    playable: boolean;
}

const subSeed = (seed: number, attempt: number): number =>
    attempt === 0 ? seed >>> 0 : (seed + Math.imul(attempt, 0x9e3779b1)) >>> 0;

function sanitize(p: GenParams, grid: GridKind): GenParams {
    const next = { ...p };

    if (grid === 'hex') next.site = 'none';

    if (next.site === 'village' && !next.road) next.site = 'none';

    if (next.site !== 'none' && !BIOMES[next.biome].sites.includes(next.site)) next.site = 'none';

    return next;
}

function applyRelief(cells: (MaterialId | null)[], cols: number, biome: GenBiome, seed: number): void {
    const ground = new Set(
        BIOMES[biome].ground.flatMap((g) =>
            floorCodes(g.family).map((c) => LEGACY_FLOOR_TO_MATERIAL[String(c)])
        )
    );

    const noise = makeNoise(seed ^ 0x7f4a7c15, 3);

    cells.forEach((id, i) => {
        if (!id || !ground.has(id)) return;

        if (noise((i % cols) * 0.6, Math.floor(i / cols) * 0.6) > RELIEF_CUT) cells[i] = 'rubble';
    });
}

function rank(cells: readonly (MaterialId | null)[]): { base: MaterialId; materials: MaterialId[] } {
    const counts = new Map<MaterialId, number>();

    for (const id of cells) if (id) counts.set(id, (counts.get(id) ?? 0) + 1);

    const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);

    return { base: ranked[0] ?? 'grass', materials: ranked.slice(1, 1 + MAX_MATERIALS) };
}

function toHex(scene: TerrainScene, art: MapArtScene, dims: { cols: number; rows: number }): void {
    const { battle } = scene;

    if (!battle) return;

    battle.walls = {};
    battle.openings = {};
    battle.cellOverrides = {};

    const hex = mapSize(dims, 'hex');

    const { blocked, sight } = stampCells(art.stamps, { ...dims, gridType: 'square' });

    for (const key of blocked) {
        const { x, y } = parseCellKey(key);

        const cell = cellAtUnitPoint(
            { x: ((x + 0.5) / dims.cols) * hex.width, y: ((y + 0.5) / dims.rows) * hex.height },
            'hex'
        );

        if (cell.x >= 0 && cell.y >= 0 && cell.x < dims.cols && cell.y < dims.rows)
            battle.cellOverrides[cellKey(cell)] = sight.has(key) ? 'pillar-rock' : 'obstacle';
    }

    battle.lights = battle.lights.map((l) => ({
        ...l,
        x: (l.x / (dims.cols * UNIT)) * hex.width,
        y: (l.y / (dims.rows * UNIT)) * hex.height,
    }));
}

function build(art: MapArtScene, input: GenerateBattleInput, relief: boolean): { scene: TerrainScene; masks: MaskSet } {
    const { cols, rows, grid, seed } = input;

    const dims = { cols, rows, grid: 'square' as const };

    const cells = cellMaterials(art, dims);

    if (relief) applyRelief(cells, cols, input.biome, seed);

    const { base, materials } = rank(cells);

    const { scene } = fromMapArtScene({ ...art, floors: {}, hardEdges: true }, dims);

    scene.base = base;
    scene.materials = materials;
    scene.seed = seed >>> 0;

    if (grid === 'hex') toHex(scene, art, { cols, rows });

    return { scene, masks: rasterizeCells({ cells, cols, rows, materials, seed }) };
}

function hexComponents(cols: number, rows: number, blocked: ReadonlySet<string>): number {
    const seen = new Set<string>();

    let comps = 0;

    for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) {
            const start = cellKey({ x, y });

            if (blocked.has(start) || seen.has(start)) continue;

            comps++;

            const stack = [{ x, y }];

            seen.add(start);

            while (stack.length) {
                const cur = stack.pop() as { x: number; y: number };

                for (const n of hexNeighbors(cur)) {
                    const key = cellKey(n);

                    if (n.x < 0 || n.y < 0 || n.x >= cols || n.y >= rows || blocked.has(key) || seen.has(key))
                        continue;

                    seen.add(key);
                    stack.push(n);
                }
            }
        }

    return comps;
}

export function isPlayable(scene: TerrainScene, masks: MaskSet, grid: GridKind): boolean {
    const { battle } = scene;

    if (!battle) return false;

    const { cols, rows } = battle;

    const derived = deriveTerrainMechanics({
        scene,
        coverage: battleCoverage(masks, scene.materials.length, { cols, rows, gridType: grid }),
        grid,
    });

    const blocked = new Set(derived.blocked);

    if (blocked.size > cols * rows * MAX_BLOCKED_SHARE) return false;

    if (grid === 'hex') return hexComponents(cols, rows, blocked) === 1;

    const draft = { ...createDraft({ cols, rows }), walls: battle.walls, openings: battle.openings };

    return passableComponents(draft, blocked).length === 1;
}

export function generateBattleTerrain(input: GenerateBattleInput): GeneratedBattle {
    const { seed, cols, rows, biome, grid } = input;

    const random = randomBattleParams(seed, biome);

    const base = sanitize({ ...random.gen, ...input.params, seed, biome }, grid);

    const dims = { cols, rows, gridType: 'square' as const };

    let last: { scene: TerrainScene; masks: MaskSet } | null = null;

    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        const params: GenParams = {
            ...base,
            seed: subSeed(seed, attempt),
            water: attempt === MAX_ATTEMPTS - 1 ? false : base.water,
        };

        if (validateGenParams(params, dims).length) throw new Error('invalid battle generator params');

        last = build(generateOpenMap(params, dims), input, random.relief);

        if (isPlayable(last.scene, last.masks, grid))
            return { ...last, attempts: attempt + 1, playable: true };
    }

    return { ...(last as { scene: TerrainScene; masks: MaskSet }), attempts: MAX_ATTEMPTS, playable: false };
}

export { CELL_PX };
