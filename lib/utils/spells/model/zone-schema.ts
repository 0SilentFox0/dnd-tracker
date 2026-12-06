import { z } from 'zod';

import { ABILITY_KEYS } from '@/lib/constants/abilities';
import { withCast } from '@/lib/utils/abilities/schema/cast-value';
import { DurationSchema } from '@/lib/utils/abilities/schema/common';
import {
    BASE_EFFECTS,
    WhenSchema,
} from '@/lib/utils/abilities/schema/effects';

const SystemTestSchema = z.strictObject({
    test: z.string().min(1).max(40),
    difficulty: z.string().max(20).optional(),
});

const WhoSchema = z.strictObject({
    tags: z.array(z.string().min(1).max(40)).min(1).max(8).optional(),
    exceptTags: z.array(z.string().min(1).max(40)).min(1).max(8).optional(),
});

export const ZoneTriggerSchema = z.object({
    /** Tag filter on the creature the trigger fires for (tags are system-defined); published as `{}` like systemTest */
    who: z
        .custom<z.infer<typeof WhoSchema>>(
            (v) => WhoSchema.safeParse(v).success
        )
        .optional(),
    save: z.object({ ability: z.enum(ABILITY_KEYS) }).optional(),
    /** A test of the rule system; published as `{}` to keep the OpenAPI doc small */
    systemTest: z
        .custom<z.infer<typeof SystemTestSchema>>(
            (v) => SystemTestSchema.safeParse(v).success
        )
        .optional(),
    effects: z
        .array(z.discriminatedUnion('kind', [...BASE_EFFECTS, WhenSchema]))
        .max(4),
    pull: z.literal('centre').optional(),
    attack: z.literal('spell').optional(),
    saveHalf: z.literal(true).optional(),
});

export const AnchoredZoneSchema = z.object({
    kind: z.literal('anchoredZone'),
    radiusFeet: withCast(z.number().int().min(5).max(60)),
    side: z.enum(['enemies', 'allies', 'all']),
    excludeBearer: z.boolean().optional(),
    onEnter: ZoneTriggerSchema.optional(),
    onTurnStart: ZoneTriggerSchema.optional(),
    suppress: z.literal('magic').optional(),
    endsWhenStartOutside: z.boolean().optional(),
    duration: DurationSchema,
});

export type ZoneTrigger = z.infer<typeof ZoneTriggerSchema>;

export type ZoneEffect = ZoneTrigger['effects'][number];

const TRIGGER_KEYS = [
    'onEnter',
    'onTurnStart',
    'onExit',
    'onTurnEnd',
    'onMove',
] as const;

/** A trigger rolls a save or a system test, not both */
export function zoneTriggerConflicts(
    zone: Partial<Record<(typeof TRIGGER_KEYS)[number], ZoneTrigger>> & {
        onRound?: readonly ZoneTrigger[];
    }
): boolean {
    const all = [
        ...TRIGGER_KEYS.map((k) => zone[k]),
        ...(zone.onRound ?? []),
    ];

    return all.some((t) => t?.save && t.systemTest);
}
