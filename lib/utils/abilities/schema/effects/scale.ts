import { z } from 'zod';

import { target } from './base';

import {
    AmountSchema,
    ScaleIdSchema,
} from '@/lib/utils/abilities/schema/common';
import { SCALE_OPS } from '@/lib/utils/abilities/schema/kinds';

export const ChangeScaleSchema = z.object({
    kind: z.literal('changeScale'),
    scale: ScaleIdSchema,
    op: z.enum(SCALE_OPS),
    amount: z
        .union([z.number().int().min(-100).max(-1), AmountSchema])
        .refine((a) => typeof a !== 'number' || Number.isInteger(a), {
            message: 'abilities.validation.wholeNumber',
        }),
    ...target,
});
