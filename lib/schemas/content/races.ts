import { z } from 'zod';

import { LIST_LIMITS } from '@/lib/constants/list-limits';
import { SYSTEM_HERO_SCHEMAS } from '@/lib/schemas/characters/systems-hero';
import { hexColorSchema, imageLinkField } from '@/lib/schemas/common';
import { AbilitiesSchema } from '@/lib/utils/abilities/schema';
import { isImageLink } from '@/lib/utils/common/image-url';
import { boundedRecord } from '@/lib/utils/common/records/bounded-record';

const passiveAbilitySchema = z
    .object({
        creatureType: z.string().trim().min(1).max(60).optional(),
        name: z.string().optional(),
        icon: z
            .string()
            .trim()
            .max(2000)
            .refine((v) => !v || isImageLink(v), 'races.validation.iconUrl')
            .optional(),
        description: z.string(),
        appearanceDescription: z.string().optional(),
        statImprovements: z.string().optional(),
        statModifiers: boundedRecord(
            z.object({
                bonus: z.boolean().optional(),
                nonNegative: z.boolean().optional(),
                alwaysZero: z.boolean().optional(),
            }),
            LIST_LIMITS.parts,
            200
        ).optional(),
    })
    .optional();

const spellSlotProgressionSchema = z
    .array(
        z.object({
            level: z.number().min(0).max(5),
            slots: z.number().min(0),
        })
    )
    .max(LIST_LIMITS.parts)
    .optional();

const raceIconSchema = imageLinkField('races.validation.iconUrl');

const raceColorSchema = z.preprocess(
    (v) => (v === '' ? null : v),
    hexColorSchema('races.validation.color').nullable().optional()
);

export const createRaceSchema = z.object({
    name: z.string().trim().min(1).max(100),
    icon: raceIconSchema,
    color: raceColorSchema,
    availableSkills: z.array(z.string()).max(LIST_LIMITS.refs).default([]),
    disabledSkills: z.array(z.string()).max(LIST_LIMITS.refs).default([]),
    passiveAbility: passiveAbilitySchema,
    abilities: AbilitiesSchema.describe('Race abilities').optional(),
    choices: SYSTEM_HERO_SCHEMAS.raceChoices.describe(
        'Race choices: lineage, skills, feats, options; an option spellId is a spell id'
    ).optional(),
    spellSlotProgression: spellSlotProgressionSchema,
});

export const updateRaceSchema = z.object({
    name: z.string().trim().min(1).max(100).optional(),
    icon: raceIconSchema,
    color: raceColorSchema,
    availableSkills: z.array(z.string()).max(LIST_LIMITS.refs).optional(),
    disabledSkills: z.array(z.string()).max(LIST_LIMITS.refs).optional(),
    passiveAbility: passiveAbilitySchema,
    abilities: AbilitiesSchema.describe('Race abilities').optional(),
    choices: SYSTEM_HERO_SCHEMAS.raceChoices.describe(
        'Race choices: lineage, skills, feats, options; an option spellId is a spell id'
    ).optional(),
    spellSlotProgression: spellSlotProgressionSchema,
});

export type UpdateRaceInput = z.infer<typeof updateRaceSchema>;
