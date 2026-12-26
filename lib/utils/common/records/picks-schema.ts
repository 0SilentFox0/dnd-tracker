import { z } from 'zod';

import { LIST_LIMITS } from '@/lib/constants/list-limits';
import { PICK_ID_RE, PICK_LIMIT } from '@/lib/constants/picks';
import { boundedRecord } from '@/lib/utils/common/records/bounded-record';

export const pickKey = z.string().regex(PICK_ID_RE, 'choices.validation.idFormat');

export const pickId = z.string().trim().min(1).max(100);

/** The picks under one pick */
export const nestedPicks = boundedRecord(
    z.array(z.object({ id: pickId })).max(PICK_LIMIT),
    LIST_LIMITS.parts,
    pickKey
);

/** What a hero picked of what a row offers: key of the question -> answers */
export const PicksSchema = boundedRecord(
    z
        .array(z.object({ id: pickId, picks: nestedPicks.optional() }))
        .max(PICK_LIMIT),
    LIST_LIMITS.parts,
    pickKey
);
