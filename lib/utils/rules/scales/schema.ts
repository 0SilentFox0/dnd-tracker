import { z } from 'zod';

import { READY_SCALE_IDS, type ReadyScaleId } from './ready/ids';

import { WORLD_SESSION_COLORS } from '@/lib/constants/campaign/world';
import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    type StaticEffect,
    StaticEffectSchema,
} from '@/lib/utils/abilities/schema/effects/effects';
import { DYNAMIC_STATS, SCALE_ID_RE } from '@/lib/utils/abilities/schema/kinds';
import type { LogLine } from '@/types/text';

export { SCALE_ID_RE };

export const MAX_SCALES = 8;

export const MAX_SCALE_THRESHOLDS = 6;

export const MAX_THRESHOLD_EFFECTS = 4;

export const MAX_SCALE_RECOVERY = 4;

export const SCALE_LIMIT = 100;

export const SCALE_APPLIES_TO = ['all', 'heroes', 'units'] as const;

export const SCALE_VISIBILITY = ['all', 'allies', 'dm'] as const;

export const SCALE_KEEP = ['battle', 'always'] as const;

export const SCALE_RECOVERY_EVENTS = [
    'shortRest',
    'longRest',
    'session',
    'day',
    'battleEnd',
] as const;

export const SCALE_THRESHOLD_WHEN = ['atLeast', 'atMost'] as const;

export const SCALE_COLORS = WORLD_SESSION_COLORS;

/** Stats a threshold may change: the others are baked in at the start of a battle */
export const THRESHOLD_STATS: ReadonlySet<string> = new Set([
    ...DYNAMIC_STATS,
    'speed',
    'scale',
]);

const value = z.number().int().min(-SCALE_LIMIT).max(SCALE_LIMIT);

const ScaleRecoverySchema = z.object({
    on: z.enum(SCALE_RECOVERY_EVENTS),
    /** A number is added to the current value */
    to: z.union([z.literal('start'), z.number().int().min(-200).max(200)]),
});

const ScaleThresholdSchema = z.object({
    id: z.string().regex(/^[a-z0-9-]{1,40}$/),
    name: z.string().trim().min(1).max(40),
    when: z.enum(SCALE_THRESHOLD_WHEN),
    value,
    effects: z.array(StaticEffectSchema).max(MAX_THRESHOLD_EFFECTS),
});

export type ScaleRecovery = z.output<typeof ScaleRecoverySchema>;

export type RecoveryEvent = ScaleRecovery['on'];

export type ScaleThreshold = z.output<typeof ScaleThresholdSchema>;

function thresholdIssue(
    effect: StaticEffect,
    scaleId: string
): string | undefined {
    if ('scale' in effect && effect.scale === scaleId)
        return 'rules.validation.scaleSelfChange';

    if (effect.kind === 'modifyStat' && !THRESHOLD_STATS.has(effect.stat))
        return 'rules.validation.scaleThresholdStat';

    return effect.duration
        ? 'rules.validation.scaleThresholdDuration'
        : undefined;
}

export const ScaleSchema = z
    .object({
        id: z.string().regex(SCALE_ID_RE),
        /** Empty only for a ready scale nobody renamed */
        name: z.string().trim().max(40),
        description: z.string().max(500).optional(),
        enabled: z.boolean(),
        color: z
            .string()
            .refine(
                (c) => SCALE_COLORS.includes(c),
                'rules.validation.scaleColor'
            ),
        appliesTo: z.enum(SCALE_APPLIES_TO),
        min: value,
        max: value,
        start: value,
        visibleTo: z.enum(SCALE_VISIBILITY),
        keep: z.enum(SCALE_KEEP),
        recovery: z.array(ScaleRecoverySchema).max(MAX_SCALE_RECOVERY),
        /** Negative changes pass over who is immune to fear */
        fear: z.boolean(),
        thresholds: z.array(ScaleThresholdSchema).max(MAX_SCALE_THRESHOLDS),
        ready: z.enum(READY_SCALE_IDS).optional().catch(undefined),
    })
    .superRefine((s, ctx) => {
        if (!s.name && !s.ready)
            ctx.addIssue({
                code: 'custom',
                path: ['name'],
                message: 'required',
            });

        if (s.min >= s.max)
            ctx.addIssue({
                code: 'custom',
                path: ['max'],
                message: 'rules.validation.scaleRange',
            });

        if (new Set(s.thresholds.map((t) => t.id)).size !== s.thresholds.length)
            ctx.addIssue({
                code: 'custom',
                path: ['thresholds'],
                message: 'rules.validation.scaleThresholdIds',
            });

        s.thresholds.forEach((t, i) =>
            t.effects.forEach((effect, j) => {
                const message = thresholdIssue(effect, s.id);

                if (message)
                    ctx.addIssue({
                        code: 'custom',
                        path: ['thresholds', i, 'effects', j],
                        message,
                    });
            })
        );
    });

export type Scale = z.output<typeof ScaleSchema>;

export const readyScaleNameRef = (ready: ReadyScaleId) =>
    textRef(`rules.readyScales.${ready}.name`);

/** The name to show; an unnamed ready scale is translated where it is rendered */
export function scaleLabel({
    name,
    ready,
}: Pick<Scale, 'name' | 'ready'>): LogLine {
    return name || !ready ? name : readyScaleNameRef(ready);
}

/** The DM's own scales, the only ones `MAX_SCALES` counts */
export const ownScales = <T extends { ready?: string }>(
    list: readonly T[]
): T[] => list.filter((s) => !s.ready);

/** Keeps the valid entries of a stored list, the first of each id and origin mark; `undefined` when it is not a list */
export function salvageScales(raw: unknown): Scale[] | undefined {
    if (!Array.isArray(raw)) return undefined;

    const byKey = new Map<string, Scale>();

    const ids = new Set<string>();

    let own = 0;

    for (const entry of raw) {
        const parsed = ScaleSchema.safeParse(entry);

        if (!parsed.success || ids.has(parsed.data.id)) continue;

        const { id, ready } = parsed.data;

        const key = ready ? `ready:${ready}` : `own:${id}`;

        if (byKey.has(key) || (!ready && ++own > MAX_SCALES)) continue;

        ids.add(id);
        byKey.set(key, parsed.data);
    }

    return [...byKey.values()];
}

export function salvageSeededScales(raw: unknown) {
    if (!Array.isArray(raw)) return undefined;

    return READY_SCALE_IDS.filter((id) => raw.includes(id));
}
