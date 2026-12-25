import { z } from 'zod';

import { LIST_LIMITS } from '@/lib/constants/list-limits';
import {
    BackgroundSelectionFields,
    CharacterFeatsSchema,
    PicksSchema,
} from '@/lib/schemas/choices';
import { boundedRecord } from '@/lib/utils/common/bounded-record';

export const ChoicesBodySchema = z
    .object({
        ...BackgroundSelectionFields,
        raceChoices: PicksSchema.optional(),
        feats: CharacterFeatsSchema.optional(),
        classChoices: boundedRecord(
            PicksSchema,
            LIST_LIMITS.parts,
            z.string().min(1).max(100)
        ).optional(),
        classSubclasses: boundedRecord(
            z.string().min(1).max(100),
            LIST_LIMITS.parts,
            z.string().min(1).max(100)
        ).optional(),
    })
    .refine(
        (b) =>
            b.backgroundId !== undefined ||
            b.backgroundChoices !== undefined ||
            b.backgroundFeatPicks !== undefined ||
            b.raceChoices !== undefined ||
            b.feats !== undefined ||
            b.classChoices !== undefined ||
            b.classSubclasses !== undefined,
        { message: 'choices.validation.nothingToSave' }
    );

export const DraftChoicesSchema = z.object({
    ...BackgroundSelectionFields,
    raceChoices: PicksSchema.optional(),
    feats: CharacterFeatsSchema.optional(),
    classChoices: PicksSchema.optional(),
});
