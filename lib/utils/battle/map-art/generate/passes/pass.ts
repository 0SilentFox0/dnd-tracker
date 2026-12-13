import type { BiomeDef } from '../biomes';
import type { GenDraft } from '../draft';
import type { GenParams } from '../types';

import type { Rng } from '@/lib/utils/common/rng';

export type Pass = (d: GenDraft, p: GenParams, b: BiomeDef, rnd: Rng) => void;
