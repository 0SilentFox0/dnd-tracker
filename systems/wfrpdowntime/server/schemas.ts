import { z } from 'zod';

import { AILMENTS_MAX } from '@/systems/wfrp/rules/public';
import { CANON_ENDEAVOURS_MAX } from '@/systems/wfrpdowntime/rules/constants';
import {
    AilmentInputSchema,
    EndeavourSchema,
} from '@/systems/wfrpdowntime/rules/schema';

const characterIds = z.array(z.string().min(1).max(64)).min(1).max(50);

export const downtimeSetSchema = z
    .object({
        // omitted with `endeavours`: the stored choice stays
        endeavour: EndeavourSchema.nullable().optional(),
        endeavours: z
            .array(EndeavourSchema)
            .max(CANON_ENDEAVOURS_MAX)
            .optional(),
        ailments: z.array(AilmentInputSchema).max(AILMENTS_MAX).optional(),
    })
    .refine((s) =>
        [s.endeavour, s.endeavours, s.ailments].some((v) => v !== undefined)
    );

export const downtimePeriodSchema = z.object({
    days: z.number().int(),
    characterIds,
});

export const downtimePeriodUndoSchema = z.object({
    periodId: z.string().min(1).max(64),
    characterIds,
});

export type DowntimeSetInput = z.infer<typeof downtimeSetSchema>;

export type DowntimePeriodInput = z.infer<typeof downtimePeriodSchema>;

export type DowntimePeriodUndoInput = z.infer<typeof downtimePeriodUndoSchema>;
