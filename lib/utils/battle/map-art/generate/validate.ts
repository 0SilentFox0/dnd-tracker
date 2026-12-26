import { BIOMES } from './biomes';
import { GEN_BIOMES, type GenBiome, type GenIssue, type GenParams } from './types';

import { MAP_LIMITS } from '@/lib/constants/battle/map-limits';
import { gridOf } from '@/lib/utils/battle/grid/geometry';
import type { MapDims } from '@/lib/utils/battle/map-art/scene';

const inRange = (n: number): boolean =>
    n >= MAP_LIMITS.minSide && n <= MAP_LIMITS.battleMaxSide;

export function validateGenParams(p: GenParams, dims: MapDims): GenIssue[] {
    const issues: GenIssue[] = [];

    if (gridOf(dims) !== 'square') issues.push({ code: 'gridNotSquare' });

    if (!inRange(dims.cols) || !inRange(dims.rows))
        issues.push({ code: 'sizeOutOfRange' });

    if (p.site === 'village' && !p.road) issues.push({ code: 'villageNeedsRoad' });

    if (p.site !== 'none' && !BIOMES[p.biome].sites.includes(p.site))
        issues.push({ code: 'siteNotAllowed' });

    return issues;
}

export type GenAdjustment =
    | { field: 'road'; to: true }
    | { field: 'biome'; to: GenBiome }
    | { field: 'site'; to: 'none'; reason: 'road' | 'biome' };

export function villageBiomeFor(biome: GenBiome): GenBiome {
    if (BIOMES[biome].sites.includes('village')) return biome;

    return GEN_BIOMES.find((b) => BIOMES[b].sites.includes('village')) ?? biome;
}

export function resolveGenPatch(
    prev: GenParams,
    patch: Partial<Omit<GenParams, 'seed'>>
): { params: GenParams; adjusted: GenAdjustment[] } {
    const next: GenParams = { ...prev, ...patch };

    const adjusted: GenAdjustment[] = [];

    if (next.site === 'village' && patch.site === 'village') {
        if (!next.road) {
            next.road = true;
            adjusted.push({ field: 'road', to: true });
        }

        const biome = villageBiomeFor(next.biome);

        if (biome !== next.biome) {
            next.biome = biome;
            adjusted.push({ field: 'biome', to: biome });
        }
    } else if (next.site === 'village' && !next.road) {
        next.site = 'none';
        adjusted.push({ field: 'site', to: 'none', reason: 'road' });
    } else if (next.site !== 'none' && !BIOMES[next.biome].sites.includes(next.site)) {
        next.site = 'none';
        adjusted.push({ field: 'site', to: 'none', reason: 'biome' });
    }

    const same = (Object.keys(prev) as (keyof GenParams)[]).every(
        (k) => prev[k] === next[k]
    );

    return { params: same ? prev : next, adjusted: same ? [] : adjusted };
}
