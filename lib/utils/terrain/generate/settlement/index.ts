import { createGenCtx, type GenCtx, type GenOpts } from '@/lib/utils/terrain/generate/settlement/context';
import { KIND_PARAMS } from '@/lib/utils/terrain/generate/settlement/kinds';
import { NAME_PARTS } from '@/lib/utils/terrain/generate/settlement/params';
import { marketStalls } from '@/lib/utils/terrain/generate/settlement/stalls';
import { buildTown } from '@/lib/utils/terrain/generate/settlement/town';
import { scatterTrees } from '@/lib/utils/terrain/generate/settlement/trees';
import { buildVillage } from '@/lib/utils/terrain/generate/settlement/village';
import { setupCoast, setupRiver, waterworks } from '@/lib/utils/terrain/generate/settlement/water';
import { roundSettlement } from '@/lib/utils/terrain/settlement/scene';
import type { Settlement } from '@/types/maps/terrain';

export type { GenOpts };

export type RawSettlement = Settlement & { nameParts: { prefix: number; suffix: number } };

export function generateSettlementRaw(o: GenOpts): RawSettlement {
    const g: GenCtx = createGenCtx(o);

    const kp = KIND_PARAMS[o.kind];

    setupCoast(g);
    setupRiver(g);

    if (g.isV) buildVillage(g, kp);
    else buildTown(g, kp);

    waterworks(g);
    scatterTrees(g);

    // name syllables are drawn last so the R stream matches the prototype; names are resolved to text by the caller
    const prefix = Math.floor(g.R() * NAME_PARTS.prefix);

    const suffix = Math.floor(g.R() * NAME_PARTS.suffix);

    const M = g.M;

    M.center = [g.cx, g.cy];
    M.rw = g.Rw;
    M.nextId = g.id();

    return Object.assign(M, { nameParts: { prefix, suffix } });
}

export const CLEARED = [
    'roads',
    'paths',
    'houses',
    'yards',
    'lots',
    'fields',
    'trees',
    'bridges',
    'towers',
    'gates',
    'decor',
    'docks',
    'boats',
    'plazas',
    'greens',
    'stalls',
    'gateIdx',
] as const;

export function generateSettlement(o: GenOpts): { settlement: Settlement; nameParts: { prefix: number; suffix: number } } {
    const { nameParts, ...M }: RawSettlement = generateSettlementRaw(o);

    if (o.clear) {
        Object.assign(M, Object.fromEntries(CLEARED.map((key) => [key, []])));

        M.castle = null;
        M.cityPoly = null;
        M.wallPoly = null;
        M.hallId = null;
    } else {
        M.stalls = marketStalls(M);
        M.nextId += M.stalls.length;
    }

    return { settlement: roundSettlement(M), nameParts };
}
