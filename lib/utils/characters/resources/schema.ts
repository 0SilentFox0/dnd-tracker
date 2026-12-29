import { z } from 'zod';

import { CONDITION_LIMITS } from '@/lib/constants/battle';
import { LIST_LIMITS } from '@/lib/constants/list-limits';
import { SCALE_ID_RE } from '@/lib/utils/abilities/schema/kinds';
import { boundedRecord } from '@/lib/utils/common/records/bounded-record';
import { MAX_MANA } from '@/lib/utils/rules/magic-layers/defaults';
import { SCALE_LIMIT } from '@/lib/utils/rules/scales/constants';
import type { CharacterResources } from '@/types/characters/state';

const count = z.number().int().min(0).max(999);

/** A mana pool is kept as a charge */
const chargeUsed = z.number().int().min(0).max(MAX_MANA);

const shape = {
    hp: z.number().int().min(0).optional(),
    tempHp: z.number().int().min(0).optional(),
    dead: z.boolean().optional(),
    slotsSpent: boundedRecord(
        count,
        10,
        z.string().regex(/^([1-9]|pact)$/)
    ).optional(),
    hitDiceSpent: boundedRecord(
        count,
        LIST_LIMITS.parts,
        z.string().min(1).max(100)
    ).optional(),
    charges: boundedRecord(
        z.object({
            used: chargeUsed,
            rest: z.enum(['short', 'long']).nullable(),
            regain: z.number().int().min(1).optional(),
        }),
        LIST_LIMITS.keys,
        z.string().min(1).max(300)
    ).optional(),
    exhaustion: z.number().int().min(0).max(CONDITION_LIMITS.levels).optional(),
    scales: boundedRecord(
        z.number().int().min(-SCALE_LIMIT).max(SCALE_LIMIT),
        LIST_LIMITS.parts,
        z.string().regex(SCALE_ID_RE)
    ).optional(),
    shortRestOpen: z.boolean().optional(),
    /** Once-per-session powers spent, keyed by ability key (long, unlike the pending queue's keys) */
    sessionUsed: boundedRecord(
        z.number().int().min(0).max(1),
        LIST_LIMITS.keys,
        z.string().min(1).max(300)
    ).optional(),
};

const poolValue = z.number().int().min(0).max(99);

const PendingSchema = boundedRecord(
    z.union([
        z.number().int().min(-99).max(99),
        z
            .array(
                z.object({
                    kind: z.string().max(30),
                    op: z.string().max(30),
                    label: z.string().max(60).optional(),
                })
            )
            .max(20),
    ]),
    LIST_LIMITS.parts,
    30
);

/** A system's queue of changes the sheet settles later; validated here, published as `{}` to keep OpenAPI small */
const pendingValue = z.custom<z.infer<typeof PendingSchema>>(
    (v) => PendingSchema.safeParse(v).success
);

const catchall = z.union([poolValue, pendingValue]);

export const CharacterResourcesSchema: z.ZodType<CharacterResources> = z
    .object(shape)
    .catchall(catchall);

export function readResources(raw: unknown): CharacterResources {
    const whole = CharacterResourcesSchema.safeParse(raw ?? {});

    if (whole.success) return whole.data;

    if (typeof raw !== 'object' || raw === null) return {};

    const kept = Object.keys(raw).flatMap((key) => {
        const field = (shape as Record<string, z.ZodType>)[key] ?? catchall;

        const parsed = field.safeParse((raw as Record<string, unknown>)[key]);

        return parsed.success && parsed.data !== undefined
            ? [[key, parsed.data] as const]
            : [];
    });

    return Object.fromEntries(kept) as CharacterResources;
}
