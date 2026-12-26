import { z } from 'zod';

import { SYSTEM_HERO_SCHEMAS } from '@/lib/schemas/characters/systems-hero';
import { AbilitiesSchema } from '@/lib/utils/abilities/schema';

const featIconSchema = z.preprocess(
    (v) => (v === '' ? null : v),
    z
        .string()
        .max(2000)
        .refine((v) => !v.startsWith('data:'), 'feats.validation.iconUrl')
        .nullable()
        .optional()
);

const featFields = {
    name: z.string().trim().min(1).max(100),
    icon: featIconSchema,
    type: SYSTEM_HERO_SCHEMAS.featType,
    prerequisite: SYSTEM_HERO_SCHEMAS.featPrerequisite,
    repeatable: z.boolean(),
    xpCost: z.number().int().min(0).max(100000).nullable().optional(),
    maxRank: z.number().int().min(1).max(20).nullable().optional(),
    description: z.string().max(8000).nullable(),
    abilities: AbilitiesSchema,
    choices: SYSTEM_HERO_SCHEMAS.featChoices,
};

export const createFeatSchema = z.object({
    ...featFields,
    type: featFields.type.default('general'),
    prerequisite: featFields.prerequisite.prefault({}),
    repeatable: featFields.repeatable.default(false),
    description: featFields.description.optional(),
    abilities: featFields.abilities.describe('Feat abilities').default([]),
    choices: featFields.choices
        .describe('Nested feat choices (no feat kind)')
        .default([]),
});

export const updateFeatSchema = z.object(featFields).partial();

export type CreateFeatInput = z.infer<typeof createFeatSchema>;

export type UpdateFeatInput = z.infer<typeof updateFeatSchema>;
