import type { BookSpell } from '@/types/content/spells';

export interface SlotGateView {
    noSlot(s: BookSpell): boolean;
    grantLabel(s: BookSpell): unknown;
    slotLeft(level: number): number;
    slot: { options: unknown[] };
    layered: boolean;
}

/** Nothing pays for the spell: no slot or reserve and no grant */
export const outOfSlots = (view: SlotGateView, s: BookSpell): boolean =>
    // a marked hero may owe something for a level 0 spell too
    (s.level > 0 || view.layered) &&
    !view.grantLabel(s) &&
    (view.noSlot(s) ||
        (!view.slot.options.length && view.slotLeft(s.level) === 0));
