import { z } from 'zod';

import { DraftChoicesSchema } from '../../rules/choices/schema';

import { ABILITY_KEYS } from '@/lib/constants/abilities';
import {
    BACKGROUND_MAX,
    GOAL_TEXT_MAX,
    GoalKind,
    MAX_GOALS,
} from '@/lib/constants/characters';
import { HERO_KINDS } from '@/lib/constants/characters/hero-kinds';
import { SKILL_KEYS } from '@/lib/utils/rules/systems/skill-keys';
import type { DraftInput } from '@/types/characters';

const score = z.number().int();

export const draftSchema = z.object({
    name: z.string().trim().min(1).max(100),
    race: z.string().min(1).max(100),
    class: z.string().min(1).max(100),
    archetype: z.enum(HERO_KINDS),
    alignment: z.string().max(100).optional(),
    background: z.string().max(BACKGROUND_MAX).optional(),
    avatar: z.string().optional(),
    method: z.enum(['standard', 'pointBuy', 'rolled']),
    strength: score,
    dexterity: score,
    constitution: score,
    intelligence: score,
    wisdom: score,
    charisma: score,
    primaryAbility: z.enum(ABILITY_KEYS).optional(),
    goals: z
        .array(
            z.object({
                text: z.string().min(1).max(GOAL_TEXT_MAX),
                kind: z.enum([
                    GoalKind.MAIN,
                    GoalKind.PERSONAL,
                    GoalKind.INNER,
                    GoalKind.SECRET,
                ]),
            })
        )
        // a re-save sends back what the sheet holds
        .max(MAX_GOALS)
        .optional(),
    choices: DraftChoicesSchema.optional(),
    classSkills: z.array(z.enum(SKILL_KEYS)).max(SKILL_KEYS.length).optional(),
}) satisfies z.ZodType<DraftInput>;

export const classDraftSchema = draftSchema
    .omit({ class: true, archetype: true })
    .extend({ classId: z.string().min(1).max(100).optional() });

export type DraftData =
    | z.infer<typeof draftSchema>
    | z.infer<typeof classDraftSchema>;
