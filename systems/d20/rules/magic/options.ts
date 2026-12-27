import { textRef } from '@/lib/utils/battle/kit';
import type {
    CastOption,
    CastResourceChoice,
} from '@/lib/utils/rules/systems/types';
import {
    resolveChosenSlot,
    spellNeedsSlot,
    spellSlotKey,
} from '@/lib/utils/systems-kit/battle';
import { slotLevel, slotRestoreOrder } from '@/lib/utils/systems-kit/spells';
import { PACT_KEY } from '@/systems/d20/constants/slots';
import { isFiveE } from '@/systems/d20/rules/damage/model';
import type { BattleParticipant } from '@/types/battle';

function option(key: string, castLevel: number, left: number): CastOption {
    return {
        key,
        castLevel,
        left,
        cost: 1,
        label: textRef(
            key === PACT_KEY
                ? 'battleWizards.flow.slot.pact'
                : 'battleWizards.flow.slot.circle',
            { level: castLevel }
        ),
    };
}

export function slotOptions(
    caster: BattleParticipant,
    { level }: CastResourceChoice
): CastOption[] {
    if (!spellNeedsSlot(level)) return [];

    const slots = caster.spellcasting.spellSlots;

    const fallback = spellSlotKey(caster, level);

    if (fallback === 'universal' || !isFiveE(caster)) {
        const left = slots[fallback]?.current ?? 0;

        return left > 0
            ? [option(fallback, slotLevel(slots, fallback) || level, left)]
            : [];
    }

    return slotRestoreOrder(slots)
        .flatMap((key) => {
            const chosen = resolveChosenSlot(caster, level, key);

            return chosen.ok
                ? [option(key, chosen.castLevel, slots[key].current)]
                : [];
        })
        .sort((a, b) => a.castLevel - b.castLevel);
}

export const slotsLeft = (caster: BattleParticipant): number =>
    Object.values(caster.spellcasting.spellSlots).reduce(
        (sum, slot) => sum + slot.current,
        0
    );

export function paidSlot(
    before: BattleParticipant,
    after: BattleParticipant
): { level: number; key: string } | null {
    const slots = before.spellcasting.spellSlots;

    const key = Object.keys(slots).find(
        (k) =>
            (after.spellcasting.spellSlots[k]?.current ?? 0) < slots[k].current
    );

    const level = key ? slotLevel(slots, key) : 0;

    return key && level > 0 ? { level, key } : null;
}
