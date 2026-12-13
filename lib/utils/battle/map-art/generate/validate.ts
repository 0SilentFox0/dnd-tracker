import { BIOMES } from './biomes';
import { GEN_SITES, type GenIssue, type GenParams, type GenSite } from './types';

import { MAP_LIMITS } from '@/lib/constants/map-limits';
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

export function availableSites(p: Pick<GenParams, 'biome' | 'road'>): GenSite[] {
    const { sites } = BIOMES[p.biome];

    return GEN_SITES.filter(
        (s) =>
            s === 'none' ||
            (sites.includes(s) && (s !== 'village' || p.road))
    );
}

export function normalizeGenParams(p: GenParams): GenParams {
    return availableSites(p).includes(p.site) ? p : { ...p, site: 'none' };
}
