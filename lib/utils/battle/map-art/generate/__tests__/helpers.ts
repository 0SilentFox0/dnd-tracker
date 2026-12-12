import { BIOMES } from '../biomes';
import { createDraft, type GenDraft } from '../draft';
import { GEN_DEFAULTS, type GenParams } from '../types';

import { mulberry32 } from '@/lib/utils/common/rng';

export const params = (over: Partial<GenParams> = {}): GenParams => ({
    ...GEN_DEFAULTS,
    ...over,
});

export const draftOf = (cols: number, rows: number): GenDraft =>
    createDraft({ cols, rows });

export const rngFor = (p: GenParams) => mulberry32(p.seed >>> 0);

export const biomeOf = (p: GenParams) => BIOMES[p.biome];
