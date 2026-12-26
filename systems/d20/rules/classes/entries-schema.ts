import { z } from 'zod';

import { MAX_CLASS_LEVEL } from '@/lib/constants/characters/classes';
import { PicksSchema } from '@/lib/utils/common/records/picks-schema';

const CharacterClassEntrySchema = z.object({
    classId: z.string().min(1),
    subclassId: z.string().min(1).nullable().optional(),
    level: z.number().int().min(1).max(MAX_CLASS_LEVEL),
    choices: PicksSchema.optional(),
});

export const CharacterClassesSchema = z
    .array(CharacterClassEntrySchema)
    .max(12)
    .refine((a) => new Set(a.map((x) => x.classId)).size === a.length, {
        message: 'classes.validation.classRepeated',
    });
