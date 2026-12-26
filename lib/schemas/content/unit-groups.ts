import { z } from 'zod';

import { LIST_LIMITS } from '@/lib/constants/list-limits';
import { isHttpUrl } from '@/lib/utils/common/image-url';
import { boundedRecord } from '@/lib/utils/common/records/bounded-record';

export const UnitGroupAppearanceSchema = z.strictObject({
    name: z.string().trim().min(1).max(100).optional(),
    icon: z.string().trim().max(2000).refine(isHttpUrl).nullable().optional(),
});

export const UnitGroupAppearancesSchema = boundedRecord(
    UnitGroupAppearanceSchema,
    LIST_LIMITS.keys,
    z.string().min(1).max(200)
);

export type UnitGroupAppearance = z.infer<typeof UnitGroupAppearanceSchema>;
