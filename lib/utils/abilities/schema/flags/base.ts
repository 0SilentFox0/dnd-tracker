import { z } from 'zod';

import { MAP_BIOMES } from '@/lib/constants/battle/map-biomes';
import {
    AbilityTargetSchema,
    DurationSchema,
} from '@/lib/utils/abilities/schema/common';
import { LinkedToConditionSchema } from '@/lib/utils/abilities/schema/effects/state';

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
