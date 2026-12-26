import { z } from 'zod';

import { ITEM_LIMITS } from '@/lib/constants/content/artifacts';
import { boundedRecord } from '@/lib/utils/common/records/bounded-record';
import type { SpecialItem } from '@/types/characters/inventory';

const id = z.string().max(100);

const itemRef = z.string().max(200);

/** Every key of `SpecialItem`; `normalizeItems` ignores any other */
const inventoryItemSchema = z.object({
    id: id.optional(),
    name: z.string().max(200),
    // a granted consumable copies the artifact description
    description: z.string().max(20000).optional(),
    quantity: z.number().max(ITEM_LIMITS.quantity).optional(),
    consumable: z.boolean().optional(),
    artifactId: itemRef.optional(),
    parameter: id.optional(),
    spellId: id.optional(),
    worthGp: z.number().max(1_000_000).optional(),
    ingredient: id.optional(),
}) satisfies z.ZodType<Partial<SpecialItem>>;

const inventoryItems = z.array(inventoryItemSchema).max(500);

const money = z.number().min(0).max(1_000_000_000);

export const updateInventorySchema = z.object({
    gold: money.optional(),
    silver: money.optional(),
    copper: money.optional(),
    equipped: boundedRecord(itemRef.optional(), 40).optional(),
    equipSlot: z
        .object({ slot: z.string().max(64), artifactId: itemRef.nullable() })
        .optional(),
    backpack: inventoryItems.optional(),
    items: inventoryItems.optional(),
});

export type InventoryUpdate = z.infer<typeof updateInventorySchema>;
