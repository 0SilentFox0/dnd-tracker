import { z } from 'zod';

import { characterFields } from './input-fields';

import {
    ABILITY_KEYS,
    SPELLCASTING_ABILITIES,
} from '@/lib/constants/abilities';
import { HERO_INITIATIVE_BOUNDS } from '@/lib/constants/characters';
import { HERO_KINDS } from '@/lib/constants/hero-kinds';
import { CharacterClassesSchema } from '@/lib/schemas/character-classes';
import { BackgroundSelectionFields } from '@/lib/schemas/choices';
import { SystemDataSchema } from '@/lib/schemas/common';
import { editBaseSchema } from '@/lib/schemas/edit-base';
import { skillLevelsInput } from '@/lib/utils/characters/skills/input';

export const updateCharacterSchema = z.object({
    ...BackgroundSelectionFields,
    name: z.string().min(1).max(100).optional(),
    level: z.number().min(1).max(30).optional(),
    class: characterFields.class.optional(),
    subclass: characterFields.subclass.nullable().optional(),
    classes: CharacterClassesSchema.optional(),
    race: z.preprocess(
        (v) => (v === '' || v === null ? undefined : v),
        characterFields.race.min(1).optional()
    ),
    subrace: characterFields.subrace.nullable().optional(),
    alignment: characterFields.alignment.nullable().optional(),
    background: characterFields.background.nullable().optional(),
    avatar: characterFields.avatar.nullable().optional(),

    strength: z.number().min(1).max(30).optional(),
    dexterity: z.number().min(1).max(30).optional(),
    constitution: z.number().min(1).max(30).optional(),
    intelligence: z.number().min(1).max(30).optional(),
    wisdom: z.number().min(1).max(30).optional(),
    charisma: z.number().min(1).max(30).optional(),

    armorClass: z.number().min(0).optional(),
    initiative: z
        .number()
        .int()
        .min(HERO_INITIATIVE_BOUNDS.MIN)
        .max(HERO_INITIATIVE_BOUNDS.MAX)
        .optional(),
    speed: z.number().min(0).optional(),

    savingThrows: characterFields.savingThrows.optional(),
    skills: skillLevelsInput.optional(),

    spellcastingAbility: z.preprocess(
        (v) => (v === '' ? null : v),
        z.enum(SPELLCASTING_ABILITIES).nullable().optional()
    ),
    spellSlots: characterFields.spellSlots.optional(),
    knownSpells: characterFields.knownSpells.optional(),

    languages: characterFields.languages.optional(),
    proficiencies: characterFields.proficiencies.optional(),
    immunities: characterFields.immunities.optional(),
    morale: z.number().min(-10).max(10).optional(),

    controlledBy: characterFields.controlledBy.optional(),

    personalSkillId: characterFields.personalSkillId.optional().nullable(),

    primaryAbility: z.enum(ABILITY_KEYS).nullable().optional(),

    archetype: z.enum(HERO_KINDS).nullable().optional(),
    characteristics: SystemDataSchema.optional(),
    systemBaseline: z.unknown().optional(),
    _base: editBaseSchema,
});

export type UpdateCharacterInput = z.infer<typeof updateCharacterSchema>;
