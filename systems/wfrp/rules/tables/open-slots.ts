import { wfrpExt, type WfrpRulesRef } from '../extensions';
import { TABLE_SLOTS, type TableSlot } from './schema';

/** The base's own tables and those of the modules the campaign plays with */
export function openTableSlots(rules: WfrpRulesRef): TableSlot[] {
    const owned = wfrpExt().tableSlots ?? [];

    const open = wfrpExt(rules).tableSlots ?? [];

    return TABLE_SLOTS.filter((s) => !owned.includes(s) || open.includes(s));
}
