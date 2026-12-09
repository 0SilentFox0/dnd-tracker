import { z } from 'zod';

import { AbilityTargetSchema, DurationSchema } from './common';
import { LinkedToConditionSchema } from './effects-state';

import { MAP_BIOMES } from '@/lib/constants/map-biomes';

export const flagBase = {
    kind: z.literal('flag'),
    target: AbilityTargetSchema.optional(),
    duration: DurationSchema.optional(),
};

export const linkableFlagBase = {
    ...flagBase,
    linkedToCondition: LinkedToConditionSchema.optional(),
};

export const ignoreDifficultTerrainFlag = z.object({
    ...flagBase,
    flag: z.literal('ignoreDifficultTerrain'),
    terrain: z.enum(MAP_BIOMES).optional(),
});
