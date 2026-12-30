import type { SlotOption } from './flow-types';

import { spellLevelRoman } from '@/lib/constants/spells/spells';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { ownPayOf } from '@/lib/utils/battle/spell/pay/own-pay';
import {
    canAfford,
    isFallbackHealth,
    layerOf,
    payOptions,
} from '@/lib/utils/battle/spell/pay/reader';
import { castResourceOf } from '@/lib/utils/battle/spell/pay/resource';
import { replacesSlots } from '@/lib/utils/battle/spell/pay/units';
import { casterPicksSlot } from '@/lib/utils/battle/spell/source/picks-slot';
import {
    resolveChosenSlot,
    spellNeedsSlot,
    spellSlotKey,
    spellSlotLeft,
} from '@/lib/utils/battle/spell/source/slot';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { slotRestoreOrder } from '@/lib/utils/spells/slot-keys';
import type { BattleParticipant } from '@/types/battle';
import type { BookSpell } from '@/types/content/spells';
import type { LogLine } from '@/types/text';

export function slotOptions(
    caster: BattleParticipant | null,
    spellLevel: number,
    rules: Pick<Ruleset, 'system'>,
    spellId = '',
    casting?: object | null
): SlotOption[] {
    const spell = { id: spellId, level: spellLevel, casting };

    if (caster && (layerOf(caster) || ownPayOf(rules, spell)))
        return casterPicksSlot(caster, rules, spell)
            ? payOptions(rules, caster, spell).map(
                  ({ key, castLevel, left, label }) => ({
                      key,
                      castLevel,
                      left,
                      label,
                      ...(isFallbackHealth(caster, key) && {
                          explicit: true as const,
                      }),
                  })
              )
            : [];

    const slots = caster?.spellcasting?.spellSlots;

    if (
        !caster ||
        !slots ||
        !casterPicksSlot(caster, rules, spell) ||
        spellLevel < 1
    )
        return [];

    return slotRestoreOrder(slots).flatMap((key) => {
        const chosen = resolveChosenSlot(caster, spellLevel, key);

        const left = slots[key]?.current ?? 0;

        if (!chosen.ok || left <= 0) return [];

        const { castLevel } = chosen;

        return [
            {
                key,
                castLevel,
                left,
                label: textRef(
                    castResourceOf(rules, caster, null)?.poolLabel?.(key) ??
                        'battleWizards.flow.slot.circle',
                    { level: castLevel }
                ),
            },
        ];
    });
}

export function spellSlotsLeft(
    caster: BattleParticipant | null,
    level: number,
    free: boolean
): number {
    // a payment that replaces slots has no per-level counter: `spellBlockedBySlots` says whether it covers the spell
    return !spellNeedsSlot(level) ||
        !caster ||
        free ||
        replacesSlots(layerOf(caster)?.pay)
        ? Infinity
        : spellSlotLeft(caster, level);
}

export const casterUsesUniversalSlot = (
    caster: BattleParticipant | null
): boolean => !!caster && spellSlotKey(caster, 1) === 'universal';

export const spellBlockedBySlots = (
    caster: BattleParticipant | null,
    level: number,
    free: boolean,
    rules: Pick<Ruleset, 'system'>,
    spellId = '',
    casting?: object | null
): boolean => {
    if (!caster || free) return false;

    const spell = { id: spellId, level, casting };

    if (layerOf(caster) || ownPayOf(rules, spell))
        return !canAfford(rules, caster, spell);

    if (level <= 0) return false;

    return (
        casterPicksSlot(caster, rules, spell) &&
        !casterUsesUniversalSlot(caster) &&
        slotOptions(caster, level, rules).length === 0
    );
};

export function spellSlotCostLabel(
    spell: BookSpell,
    opts: {
        free: boolean;
        universal: boolean;
        chosen?: LogLine;
        /** Caption of a campaign payment, which spends no slot */
        paid?: LogLine;
        /** The spell is priced by its own weight, so its level says nothing */
        weighed?: boolean;
    }
): LogLine | null {
    if (!opts.weighed && !spellNeedsSlot(spell.level)) return null;

    if (opts.free) return textRef('battleWizards.flow.cost.free');

    if (opts.paid !== undefined) return opts.paid;

    if (opts.weighed) return null;

    if (opts.chosen)
        return textRef('battleWizards.flow.cost.chosen', { slot: opts.chosen });

    return opts.universal
        ? textRef('battleWizards.flow.cost.universal')
        : textRef('battleWizards.flow.cost.level', {
              level: spellLevelRoman(spell.level),
          });
}
