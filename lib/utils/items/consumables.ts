import { normalizeItems } from '@/lib/utils/inventory/items';
import type { ItemRowLike } from '@/lib/utils/items/compose';
import {
    CONSUMABLE_POOL_PREFIX,
    consumablePoolKey,
    isConsumablePool,
} from '@/lib/utils/items/pools';
import {
    getRow,
    resolveItemRow,
    type RowsById,
} from '@/lib/utils/items/resolve';
import type { AbilityPool, BattleParticipant } from '@/types/battle';
import type { SpecialItem } from '@/types/characters/inventory';

export interface ConsumableEntry<R> {
    itemId: string;
    quantity: number;
    row: R;
    spellId?: string;
    label?: string;
}

export function consumableEntries<R extends ItemRowLike>(
    items: unknown,
    rowsById: RowsById<R>
): ConsumableEntry<R>[] {
    return normalizeItems(items).flatMap((i) => {
        const row = i.artifactId ? getRow(rowsById, i.artifactId) : undefined;

        const resolved =
            row && i.parameter
                ? resolveItemRow(`${row.id}~${i.parameter}`, rowsById)
                : row;

        return resolved && i.quantity > 0
            ? [
                  {
                      itemId: i.id,
                      quantity: i.quantity,
                      row: resolved,
                      ...(i.spellId && { spellId: i.spellId, label: i.name }),
                  },
              ]
            : [];
    });
}

export const consumablePools = (
    entries: readonly ConsumableEntry<ItemRowLike>[]
): Record<string, AbilityPool> =>
    Object.fromEntries(
        entries.map((e) => [
            consumablePoolKey(e.itemId),
            { label: e.label ?? e.row.name, max: e.quantity, rest: null },
        ])
    );

export function consumableSpend(p: BattleParticipant): Record<string, number> {
    return Object.fromEntries(
        Object.keys(p.battleData.pools ?? {})
            .filter(isConsumablePool)
            .flatMap((key) => {
                const used = p.battleData.abilityUsage?.[key]?.battle ?? 0;

                return used > 0
                    ? [
                          [
                              key.slice(CONSUMABLE_POOL_PREFIX.length),
                              used,
                          ] as const,
                      ]
                    : [];
            })
    );
}

/** `index` = how many stacks stayed before this one, so undoing in reverse order puts a removed stack back in place. */
export interface TakenItem {
    item: SpecialItem;
    qty: number;
    index: number;
}

export function spendConsumables(
    items: SpecialItem[],
    spent: Record<string, number>
): { items: SpecialItem[]; taken: TakenItem[] } {
    const taken: TakenItem[] = [];

    const next: SpecialItem[] = [];

    for (const item of items) {
        const qty = Math.min(spent[item.id] ?? 0, item.quantity);

        if (qty > 0) taken.push({ item, qty, index: next.length });

        if (qty <= 0) next.push(item);
        else if (item.quantity > qty)
            next.push({ ...item, quantity: item.quantity - qty });
    }

    return { items: next, taken };
}

export function returnConsumables(
    items: SpecialItem[],
    taken: readonly TakenItem[]
): SpecialItem[] {
    return taken.reduceRight((acc, { item, qty, index }) => {
        const at = acc.findIndex((i) => i.id === item.id);

        return at < 0
            ? acc.toSpliced(index, 0, { ...item, quantity: qty })
            : acc.with(at, { ...acc[at], quantity: acc[at].quantity + qty });
    }, items);
}
