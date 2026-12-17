import { generateBattleTerrain, type GeneratedBattle } from '../index';

import type { GenBiome } from '@/lib/utils/battle/map-art/generate/types';
import { battleCoverage } from '@/lib/utils/terrain/battle-coverage';
import { dominantMaterial } from '@/lib/utils/terrain/mask/coverage';

export const COLS = 28;

export const ROWS = 24;

export const make = (seed: number, biome: GenBiome = 'forest', grid: 'square' | 'hex' = 'square'): GeneratedBattle =>
    generateBattleTerrain({ seed, cols: COLS, rows: ROWS, biome, grid });

export interface Metrics {
    shares: Record<string, number>;
    stamps: number;
    water: number;
    rock: number;
}

function regions(ids: (string | null)[], match: (id: string | null) => boolean): number {
    const seen = new Set<number>();

    let n = 0;

    for (let i = 0; i < ids.length; i++) {
        if (!match(ids[i]) || seen.has(i)) continue;

        n++;

        const stack = [i];

        seen.add(i);

        while (stack.length) {
            const cur = stack.pop() as number;

            const x = cur % COLS;

            for (const next of [x > 0 ? cur - 1 : -1, x < COLS - 1 ? cur + 1 : -1, cur - COLS, cur + COLS])
                if (next >= 0 && next < ids.length && !seen.has(next) && match(ids[next])) {
                    seen.add(next);
                    stack.push(next);
                }
        }
    }

    return n;
}

export function metricsOf({ scene, masks }: GeneratedBattle): Metrics {
    const count = scene.materials.length;

    const cov = battleCoverage(masks, count, { cols: COLS, rows: ROWS });

    const ids = Array.from({ length: COLS * ROWS }, (_, i) => {
        const dom = dominantMaterial(cov, i, count);

        return dom === null ? scene.base : scene.materials[dom];
    });

    const shares: Record<string, number> = {};

    for (const id of ids) if (id) shares[id] = (shares[id] ?? 0) + 1 / ids.length;

    return {
        shares,
        stamps: scene.stamps.length,
        water: regions(ids, (id) => id === 'deep-water'),
        rock: regions(ids, (id) => id === 'rubble'),
    };
}

export function distance(a: Metrics, b: Metrics): number {
    const keys = new Set([...Object.keys(a.shares), ...Object.keys(b.shares)]);

    let tv = 0;

    for (const k of keys) tv += Math.abs((a.shares[k] ?? 0) - (b.shares[k] ?? 0));

    const rel = (x: number, y: number) => Math.abs(x - y) / Math.max(1, x, y);

    return Math.max(tv / 2, rel(a.stamps, b.stamps), rel(a.water, b.water), rel(a.rock, b.rock));
}
