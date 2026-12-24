import { z } from 'zod';

import { characterFields } from './input-fields';

import {
    ABILITY_KEYS,
    SPELLCASTING_ABILITIES,
} from '@/lib/constants/abilities';
import {
    CharacterType,
    HERO_INITIATIVE_BOUNDS,
} from '@/lib/constants/characters';
import { HERO_ARCHETYPE_KEYS } from '@/lib/constants/hero-archetypes';
import {
    BackgroundSelectionFields,
    CharacterFeatsSchema,
    PicksSchema,
} from '@/lib/schemas/choices';
import { CharacterClassesSchema } from '@/lib/schemas/character-classes';
import { SystemDataSchema } from '@/lib/schemas/common';
import { skillLevelsInput } from '@/lib/utils/characters/skills/input';

export const createCharacterSchema = z.object({
    name: z.string().min(1).max(100),
    type: z.enum([CharacterType.PLAYER, CharacterType.NPC_HERO]),
    controlledBy: characterFields.controlledBy,
    level: z.number().min(1).max(30).default(1),
    class: characterFields.class.optional(),
    subclass: characterFields.subclass.optional(),
    classes: CharacterClassesSchema.optional(),
    ...BackgroundSelectionFields,
    raceChoices: PicksSchema.optional(),
    feats: CharacterFeatsSchema.optional(),
    archetype: z.enum(HERO_ARCHETYPE_KEYS).nullable().optional(),
    race: characterFields.race.default(''),
    subrace: characterFields.subrace.optional(),
    alignment: characterFields.alignment.optional(),
    background: characterFields.background.optional(),
    avatar: characterFields.avatar.optional(),

    strength: z.number().min(1).max(30).default(10),
    dexterity: z.number().min(1).max(30).default(10),
    constitution: z.number().min(1).max(30).default(10),
    intelligence: z.number().min(1).max(30).default(10),
    wisdom: z.number().min(1).max(30).default(10),
    charisma: z.number().min(1).max(30).default(10),

    armorClass: z.number().min(0).default(10),
    initiative: z
        .number()
        .int()
        .min(HERO_INITIATIVE_BOUNDS.MIN)
        .max(HERO_INITIATIVE_BOUNDS.MAX)
        .optional(),
    speed: z.number().min(0).default(30),

    savingThrows: characterFields.savingThrows.default({}),
    skills: skillLevelsInput.default({}),

    spellcastingAbility: z.enum(SPELLCASTING_ABILITIES).nullable().optional(),
    spellSlots: characterFields.spellSlots.default({}),
    knownSpells: characterFields.knownSpells.default([]),

    languages: characterFields.languages.default([]),
    proficiencies: characterFields.proficiencies.default({}),
    immunities: characterFields.immunities.default([]),
    morale: z.number().min(-10).max(10).default(0),

    personalSkillId: characterFields.personalSkillId.optional().nullable(),
    primaryAbility: z.enum(ABILITY_KEYS).nullable().optional(),
    characteristics: SystemDataSchema.optional(),
});

export type CreateCharacterInput = z.infer<typeof createCharacterSchema>;
