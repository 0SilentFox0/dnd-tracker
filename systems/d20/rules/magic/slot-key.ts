import { resolveChosenSlot } from '@/lib/utils/systems-kit/battle';
import { slotLevel, slotRestoreOrder } from '@/lib/utils/systems-kit/spells';
import type { BattleParticipant } from '@/types/battle';

export function slotKeyFor(
    caster: BattleParticipant,
    level: number
): string | undefined {
    const slots = caster.spellcasting.spellSlots ?? {};

    return slotRestoreOrder(slots).find(
        (key) =>
            slotLevel(slots, key) === level &&
            resolveChosenSlot(caster, level, key).ok
    );
}

export const hasAvailableSlot = (caster: BattleParticipant): boolean =>
    Object.values(caster.spellcasting?.spellSlots ?? {}).some(
        (s) => s.current > 0
    );
