import { z } from 'zod';

import { ABILITY_KEYS } from '@/lib/constants/abilities';
import {
    BASE_EFFECTS,
    WhenSchema,
} from '@/lib/utils/abilities/schema/effects';

const SystemTestSchema = z.strictObject({
    test: z.string().min(1).max(40),
    difficulty: z.string().max(20).optional(),
});

export const ZoneTriggerSchema = z.object({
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
