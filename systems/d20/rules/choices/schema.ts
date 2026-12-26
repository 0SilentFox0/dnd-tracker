import { z } from 'zod';

import { LIST_LIMITS } from '@/lib/constants/list-limits';
import { boundedRecord } from '@/lib/utils/common/records/bounded-record';
import {
    editBaseSchema,
    PicksSchema,
} from '@/lib/utils/systems-kit/schemas';
import {
    BackgroundSelectionFields,
    CharacterFeatsSchema,
} from '@/systems/d20/rules/choices/definitions/schema';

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
        _base: editBaseSchema,
    })
    .refine(
        (b) =>
            b._base !== undefined ||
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
