import { z } from 'zod';

import { LIST_LIMITS } from '@/lib/constants/list-limits';
import { boundedRecord } from '@/lib/utils/common/records/bounded-record';
import { normalizeItems } from '@/lib/utils/inventory/items';
import type { TakenItem } from '@/lib/utils/items/consumables';
import type { Purse } from '@/types/characters/inventory';

/** What completing a battle really took from and gave to one character; a rollback returns exactly this. */
export interface SettledCharacter {
    items?: TakenItem[];
    coins?: Purse;
    xp?: number;
    /** The numbers of scales the completion replaced; `before: null` was not stored */
    scales?: Record<string, { before: number | null; after: number }>;
    /** Records of the rule system's additive writes, by part key; the only entry that outlives a rollback */
    system?: Record<string, unknown>;
}

/** Keyed by character id */
export type BattleSettlement = Record<string, SettledCharacter>;

const takenItemSchema = z.object({
    item: z.unknown().transform((raw, ctx) => {
        const [item] = normalizeItems([raw]);

        if (item) return item;

        ctx.addIssue({ code: 'custom', message: 'stored.json.object' });

        return z.NEVER;
    }),
    qty: z.number().int().positive(),
    index: z.number().int().nonnegative().catch(0),
});

const coin = z.number().int();

const settledCharacterSchema = z.object({
    items: z
        .array(z.unknown())
        .transform((items) =>
            items.flatMap((raw) => takenItemSchema.safeParse(raw).data ?? [])
        )
        .optional()
        .catch(undefined),
    coins: z.object({ gp: coin, sp: coin, cp: coin }).optional().catch(undefined),
    xp: z.number().int().positive().optional().catch(undefined),
    scales: boundedRecord(
        z.object({ before: coin.nullable(), after: coin }),
        LIST_LIMITS.keys
    )
        .optional()
        .catch(undefined),
    system: z.record(z.string(), z.unknown()).optional().catch(undefined),
});

/** Malformed parts are dropped one by one: a damaged ledger must not block the rollback itself. */
export function readSettlement(raw: unknown): BattleSettlement {
    const stored = z.record(z.string(), z.unknown()).safeParse(raw).data ?? {};

    return Object.fromEntries(
        Object.entries(stored).flatMap(([id, value]) => {
            const { data } = settledCharacterSchema.safeParse(value);

            return data ? [[id, data]] : [];
        })
    );
}

export function mergeSettlements(
    ...parts: readonly BattleSettlement[]
): BattleSettlement {
    const merged: BattleSettlement = {};

    for (const [id, next] of parts.flatMap((p) => Object.entries(p))) {
        const items = [...(merged[id]?.items ?? []), ...(next.items ?? [])];

        merged[id] = {
            ...merged[id],
            ...next,
            ...(items.length > 0 && { items }),
        };
    }

    return merged;
}
