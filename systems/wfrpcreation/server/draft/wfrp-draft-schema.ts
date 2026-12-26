import { z } from 'zod';

import {
    BACKGROUND_MAX,
    CharacterType,
    GOAL_TEXT_MAX,
    GoalKind,
    MAX_GOALS,
} from '@/lib/constants/characters';
import { LIST_LIMITS } from '@/lib/constants/list-limits';
import { boundedRecord } from '@/lib/utils/common/records/bounded-record';
import {
    CHARACTERISTIC_KEYS,
    SKILL_ADVANCE_KEY_RE,
} from '@/systems/wfrp/rules/public';
import type {
    WfrpDraftIdentityInput,
    WfrpDraftInput,
} from '@/systems/wfrpcreation/api/draft';

const roll = z.array(z.number().int()).max(12);

const goals = z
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
    .optional();

const skillKey = z.string().regex(SKILL_ADVANCE_KEY_RE);

const canon = z
    .object({
        speciesRolled: z.boolean().optional(),
        distribution: z
            .partialRecord(
                z.enum(CHARACTERISTIC_KEYS),
                z.number().int().min(0).max(6)
            )
            .optional(),
        speciesSkills: z.array(skillKey).max(10).optional(),
        speciesTalents: z.array(z.string().min(1).max(100)).max(5).optional(),
        careerSkills: boundedRecord(
            z.number().int().min(0).max(3),
            LIST_LIMITS.parts,
            skillKey
        ).optional(),
        careerTalent: z.string().min(1).max(100).optional(),
        careerTrappings: z.array(z.string().min(1).max(100)).max(2).optional(),
    })
    .optional();

const owner = z
    .object({
        type: z.enum([CharacterType.PLAYER, CharacterType.NPC_HERO]),
        controlledBy: z.string().max(100),
    })
    .optional();

const identity = {
    name: z.string().trim().min(1).max(100),
    alignment: z.string().max(100).optional(),
    background: z.string().max(BACKGROUND_MAX).optional(),
    avatar: z.string().optional(),
    goals,
};

export const wfrpDraftIdentitySchema = z.object(
    identity
) satisfies z.ZodType<WfrpDraftIdentityInput>;

export const wfrpDraftSchema = z.object({
    ...identity,
    speciesId: z.string().min(1).max(100),
    career: z.object({
        mode: z.enum(['rolled', 'choice', 'free']),
        careerId: z.string().min(1).max(100),
    }),
    stats: z.discriminatedUnion('mode', [
        z.object({ mode: z.literal('rolled'), rolls: roll }),
        z.object({
            mode: z.literal('rearranged'),
            rolls: roll,
            arranged: roll,
        }),
        z.object({ mode: z.literal('free'), points: roll }),
    ]),
    talents: z.array(z.string().min(1).max(100)).max(5),
    canon,
    owner,
}) satisfies z.ZodType<WfrpDraftInput>;
