import { z } from 'zod';

import { LIGHT_LEVELS } from '@/lib/constants/battle-light';

export const mapLightSchema = z
    .object({
        ambientLight: z.enum(LIGHT_LEVELS).nullish(),
        opacity: z.number().min(0).max(1).optional(),
    })
    .refine((v) => v.ambientLight !== undefined || v.opacity !== undefined);
