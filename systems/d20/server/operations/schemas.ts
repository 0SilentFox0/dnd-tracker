import { z } from 'zod';

import { boundedRecord } from '@/lib/utils/common/records/bounded-record';

export const hitDieSchema = z.object({ classId: z.string().min(1).max(100) });

export const arcaneRecoverySchema = z.object({
    picks: boundedRecord(
        z.number().int().min(1).max(9),
        10,
        z.string().regex(/^(\d|mana|\d:.{1,100})$/)
    ),
});

export type ArcaneRecoveryInput = z.infer<typeof arcaneRecoverySchema>;

export type HitDieInput = z.infer<typeof hitDieSchema>;
