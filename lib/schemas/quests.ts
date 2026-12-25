import { z } from 'zod';

import { API_ERRORS } from '@/lib/constants/api-errors';

const questFields = {
    title: z.string().trim().min(1).max(200),
    description: z.string().max(10000),
    kind: z.enum(['main', 'side']),
    status: z.enum(['active', 'completed', 'failed']),
    visible: z.boolean(),
    notes: z.string().max(10000),
    reward: z.string().max(2000),
    markerId: z.string().min(1).nullable(),
    objectives: z
        .array(
            z
                .object({
                    title: z.string().trim().min(1).max(500),
                    completed: z.boolean().default(false),
                    failed: z.boolean().default(false),
                    visible: z.boolean().default(false),
                })
                .strict()
                .refine((o) => !(o.completed && o.failed), {
                    message: API_ERRORS.QUEST_OBJECTIVE_STATE,
                })
        )
        .max(100),
};

export const questSchema = z
    .object({
        ...questFields,
        description: questFields.description.default(''),
        kind: questFields.kind.default('main'),
        status: questFields.status.default('active'),
        visible: questFields.visible.default(false),
        notes: questFields.notes.default(''),
        reward: questFields.reward.default(''),
        markerId: questFields.markerId.default(null),
        objectives: questFields.objectives.default([]),
    })
    .strict();
/** An edit names only what changed, so an absent field stays as stored: no defaults here */
export const questUpdateSchema = z.object(questFields).partial().strict();
export const questStatusSchema = z
    .object({ status: z.enum(['active', 'completed', 'failed']) })
    .strict();
export const objectiveStateSchema = z
    .object({ state: z.enum(['open', 'completed', 'failed']) })
    .strict();
export const questTrackingSchema = z.object({ tracked: z.boolean() }).strict();
export type QuestInput = z.infer<typeof questSchema>;
