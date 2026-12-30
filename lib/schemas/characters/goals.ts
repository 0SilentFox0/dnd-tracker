import { z } from 'zod';

import { GoalStatus } from '@/lib/constants/characters';
import {
    GOAL_TEXT_MAX,
    GOAL_TITLE_MAX,
    GoalAuthor,
    GoalKind,
    MAX_GOALS,
} from '@/lib/constants/characters';
import type { CharacterGoal } from '@/types/characters/state';

export const goalInputSchema = z.object({
    id: z.string().min(1).max(40),
    text: z.string().trim().min(1).max(GOAL_TEXT_MAX),
    title: z.string().trim().max(GOAL_TITLE_MAX).optional(),
    kind: z
        .enum([
            GoalKind.MAIN,
            GoalKind.PERSONAL,
            GoalKind.INNER,
            GoalKind.SECRET,
        ])
        .optional(),
    status: z.enum([GoalStatus.ACTIVE, GoalStatus.DONE, GoalStatus.FAILED]),
    author: z.nativeEnum(GoalAuthor).optional(),
});

/** The goals a new hero or a draft is created with */
export const draftGoalsSchema = z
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
    .max(MAX_GOALS);

export type GoalInput = z.infer<typeof goalInputSchema>;

export const characterGoalsSchema = z
    .array(goalInputSchema.required({ author: true }))
    .max(MAX_GOALS);

export const putGoalsSchema = z.object({
    goals: z.array(goalInputSchema).max(MAX_GOALS),
    seen: z.array(z.string().max(40)).max(200).optional(),
});

const { shape } = goalInputSchema;

/** A stored goal needs an id and a text; any other unreadable field costs itself only */
const storedGoalSchema = z.object({
    id: z.string().min(1),
    text: z.string().min(1),
    title: shape.title.catch(undefined),
    kind: shape.kind.catch(undefined),
    status: shape.status.catch(GoalStatus.ACTIVE),
    author: z.nativeEnum(GoalAuthor).catch(GoalAuthor.PLAYER),
});

export function parseGoals(raw: unknown): CharacterGoal[] {
    if (!Array.isArray(raw)) return [];

    return raw.flatMap((item) => {
        const parsed = storedGoalSchema.safeParse(item);

        return parsed.success ? [parsed.data] : [];
    });
}
