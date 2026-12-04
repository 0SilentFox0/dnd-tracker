import type { StoredSpellSlots } from '@/lib/utils/spells/slot-keys';

export function slotsSpentAfterCast(
    before: StoredSpellSlots,
    after: StoredSpellSlots,
    slotsSpent: Record<string, number>
): Record<string, number> {
    const next = { ...slotsSpent };

    for (const [key, slot] of Object.entries(after)) {
        const used = (before[key]?.current ?? slot.current) - slot.current;

        if (used > 0) next[key] = (next[key] ?? 0) + used;
    }

    return next;
}
