import { z } from 'zod';

import { PLAN_LIMITS } from '@/lib/constants/battle/plan';
import { LIST_LIMITS } from '@/lib/constants/list-limits';
import { mapTerrainSchema } from '@/lib/schemas/battle/battles';
import { editBaseSchema } from '@/lib/schemas/edit-base';
import {
    mapBackgroundSchema,
    motionConfigSchema,
    weatherKindSchema,
} from '@/lib/schemas/maps/battle-map-config';
import { cellKeySchema } from '@/lib/schemas/maps/grid-keys';
import { boundedRecord } from '@/lib/utils/common/records/bounded-record';
import { isRecord } from '@/lib/utils/common/records/is-record';
import type { BattlePlan } from '@/types/battle/plan';

const STORED_URL = /^(https:\/\/\S+|\/battle-maps\/[\w.-]+\.(webp|jpg|png))$/;

const STORED_READ_URL =
    /^(https?:\/\/\S+|\/battle-maps\/[\w.-]+\.(webp|jpg|png))$/;

const LOCAL_URL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/\S+$/;

// NEXT_PUBLIC_ twin covers client bundles; local `next start` runs are not production deployments
const isProductionDeployment = () =>
    (process.env.VERCEL_ENV ?? process.env.NEXT_PUBLIC_VERCEL_ENV) ===
    'production';

export const isStoredPlanUrl = (value: string) =>
    STORED_URL.test(value) ||
    (!isProductionDeployment() && LOCAL_URL.test(value));

const side = z.enum(['ally', 'enemy']);

const ref = z.string().min(1).max(200);

const cells = z.array(cellKeySchema).min(1).max(400);

const percent = z.number().int().min(1).max(99);

const whoSchema = z.union([
    z.object({ side }),
    z.object({ participantId: ref }),
    z.literal('any'),
]);

const eventSchema = z.discriminatedUnion('type', [
    z.object({
        type: z.literal('roundStart'),
        round: z.number().int().min(1),
    }),
    z.object({ type: z.literal('roundEnd'), round: z.number().int().min(1) }),
    z.object({ type: z.literal('turnStart'), participantId: ref }),
    z.object({ type: z.literal('hpCrossBelow'), who: whoSchema, percent }),
    z.object({ type: z.literal('down'), who: whoSchema }),
    z.object({ type: z.literal('dead'), who: whoSchema }),
    z.object({
        type: z.literal('aliveAtMost'),
        side,
        count: z.number().int().min(0).max(100),
    }),
]);

const conditionSchema = z.discriminatedUnion('type', [
    z.object({ type: z.literal('roundAtLeast'), n: z.number().int().min(1) }),
    z.object({
        type: z.enum(['hpBelow', 'hpAbove']),
        who: whoSchema,
        all: z.literal(true).optional(),
        percent,
    }),
    z.object({ type: z.literal('alive'), participantId: ref }),
]);

const terrainShape = mapTerrainSchema.shape.terrain.unwrap();

function actionSchemaFor(background: z.ZodType<string>) {
    return z.discriminatedUnion('type', [
        z.object({
            type: z.literal('revealReserve'),
            participantIds: z.array(ref).min(1).max(50),
            cells: cells.optional(),
        }),
        z.object({ type: z.literal('background'), url: background }),
        z.object({
            type: z.literal('motion'),
            motion: motionConfigSchema.nullable(),
        }),
        z.object({
            type: z.literal('weather'),
            weather: weatherKindSchema.nullable(),
        }),
        z.object({
            type: z.literal('terrain'),
            cells,
            kind: z.enum(['wall', 'barrier', 'hazard', 'difficult']),
            label: z.string().max(60).optional(),
            rounds: z.number().int().min(1).max(20).optional(),
            damage: terrainShape.shape.damage,
        }),
        z.object({
            type: z.literal('audio'),
            trackId: z.string().min(1).max(200).nullable(),
        }),
        z.object({
            type: z.literal('message'),
            text: z.string().min(1).max(PLAN_LIMITS.text),
            audience: z.enum(['dm', 'players', 'all']),
        }),
    ]);
}

function triggerSchemaFor(background: z.ZodType<string>) {
    return z.object({
        id: z.string().min(1).max(100),
        label: z.string().max(PLAN_LIMITS.label),
        mode: z.enum(['auto', 'ask']).default('ask'),
        repeat: z.boolean().default(false),
        enabled: z.boolean().default(true),
        when: eventSchema,
        conditions: z.array(conditionSchema).max(10),
        actions: z
            .array(actionSchemaFor(background))
            .min(1)
            .max(PLAN_LIMITS.actions),
    });
}

// lenient on read so an environment gate never drops a stored plan; the gate applies to input only
const storedUrl = z
    .string()
    .max(2048)
    .refine((value) => STORED_READ_URL.test(value));

const gatedUrl = z.string().max(2048).refine(isStoredPlanUrl);

const inputUrl = z.union([mapBackgroundSchema.unwrap(), gatedUrl]);

export const planTriggerSchema = triggerSchemaFor(storedUrl);

const planStateSchema = z.object({
    fired: boundedRecord(z.number().int(), LIST_LIMITS.keys, 200).default({}),
    pending: z
        .array(
            z.object({
                id: z.string(),
                triggerId: z.string(),
                firedAt: z.object({
                    round: z.number().int(),
                    seq: z.number().int(),
                }),
            })
        )
        .max(LIST_LIMITS.keys)
        .default([]),
});

export const battlePlanSchema = z.object({
    triggers: z.array(planTriggerSchema).max(PLAN_LIMITS.triggers),
    state: planStateSchema.default({ fired: {}, pending: [] }),
});

export const planUpdateBodySchema = z.object({
    triggers: z
        .array(triggerSchemaFor(inputUrl))
        .max(PLAN_LIMITS.triggers)
        .refine(
            (list) => new Set(list.map((t) => t.id)).size === list.length,
            'duplicate trigger id'
        ),
    _base: editBaseSchema,
});

export const planResolveBodySchema = z.object({
    itemId: z.string().min(1),
    apply: z.union([
        z.literal('all'),
        z.literal('none'),
        z.array(z.number().int().min(0)).max(PLAN_LIMITS.actions),
    ]),
});

export function parsePlan(raw: unknown): BattlePlan | null {
    if (raw == null) return null;

    const res = battlePlanSchema.safeParse(raw);

    if (res.success) return res.data;

    console.warn('[battle-plan] stored plan failed validation', {
        issues: res.error.issues.slice(0, 5).map((i) => i.path.join('.')),
    });

    return salvagePlan(raw);
}

/** Trigger by trigger: a plan read as none is written over by the next save */
function salvagePlan(raw: unknown): BattlePlan | null {
    if (!isRecord(raw) || !Array.isArray(raw.triggers)) return null;

    const triggers = raw.triggers.flatMap((t) => {
        const parsed = planTriggerSchema.safeParse(t);

        return parsed.success ? [parsed.data] : [];
    });

    if (triggers.length === 0) return null;

    const state = planStateSchema.safeParse(raw.state ?? {});

    return {
        triggers,
        state: state.success ? state.data : { fired: {}, pending: [] },
    };
}

export type PlanUpdateBody = z.infer<typeof planUpdateBodySchema>;

export type PlanResolveBody = z.infer<typeof planResolveBodySchema>;
