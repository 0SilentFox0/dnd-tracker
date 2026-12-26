import { z } from 'zod';

import { LIST_LIMITS } from '@/lib/constants/list-limits';
import { boundedRecord } from '@/lib/utils/common/records/bounded-record';

/** `_base` of an editor's body; apart from `edit-patch`, which client entry chunks import without zod */
export const editBaseSchema = boundedRecord(
    z.string().max(32),
    LIST_LIMITS.parts
).optional();
