import { BIOMES } from './biomes';
import type { GenIssue, GenParams } from './types';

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
