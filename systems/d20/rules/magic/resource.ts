import { paidSlot, slotOptions, slotsLeft } from './options';
import { hasAvailableSlot, slotKeyFor } from './slot-key';

import { API_ERRORS } from '@/lib/constants/api-errors';
import type {
    CastResourceChoice,
    CastResourceGate,
    RuleSystemMagicResource,
} from '@/lib/utils/rules/systems/types';
import { resolveChosenSlot, spellNeedsSlot, spellSlotKey } from '@/lib/utils/systems-kit/battle';
import { PACT_KEY } from '@/systems/d20/constants/slots';
import { isFiveE } from '@/systems/d20/rules/damage/model';
import type { BattleParticipant } from '@/types/battle';

function canCastWithSlot(
    caster: BattleParticipant,
    { level, slotKey }: CastResourceChoice
): CastResourceGate {
    if (!spellNeedsSlot(level)) return { ok: true };

    if (slotKey) {
        const chosen = resolveChosenSlot(caster, level, slotKey);

        return chosen.ok ? { ok: true, castLevel: chosen.castLevel } : chosen;
    }

    const slot = caster.spellcasting.spellSlots[spellSlotKey(caster, level)];

    return slot && slot.current > 0
        ? { ok: true }
        : { ok: false, error: API_ERRORS.BATTLE_NO_FREE_SLOT_TO_CAST };
}

function spendSlot(
    caster: BattleParticipant,
    { level, slotKey }: CastResourceChoice
): BattleParticipant {
    if (!spellNeedsSlot(level)) return caster;

    const key = slotKey ?? spellSlotKey(caster, level);

    const spent = caster.spellcasting.spellSlots[key];

    if (!spent) return caster;

    return {
        ...caster,
        spellcasting: {
            ...caster.spellcasting,
            spellSlots: {
                ...caster.spellcasting.spellSlots,
                [key]: { ...spent, current: spent.current - 1 },
            },
        },
    };
}

export const D20_SPELL_RESOURCE: RuleSystemMagicResource = {
    picksSlot: isFiveE,
    canCast: canCastWithSlot,
    spend: spendSlot,
    slotKeyFor,
    poolLabel: (key) =>
        key === PACT_KEY ? 'battleWizards.flow.slot.pact' : undefined,
    hasAvailable: hasAvailableSlot,
    options: slotOptions,
    remaining: slotsLeft,
    paidLevel: paidSlot,
    shortRestPools: [PACT_KEY],
};
