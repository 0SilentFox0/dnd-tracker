import type { SlotOption } from './flow-types';

import { spellLevelRoman } from '@/lib/constants/spells/spells';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { casterPicksSlot } from '@/lib/utils/battle/spell/source/picks-slot';
import {
    resolveChosenSlot,
    spellNeedsSlot,
    spellSlotKey,
    spellSlotLeft,
} from '@/lib/utils/battle/spell/source/slot';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { slotRestoreOrder } from '@/lib/utils/spells/slot-keys';
import type { BattleParticipant } from '@/types/battle';
import type { BookSpell } from '@/types/content/spells';
import type { LogLine } from '@/types/text';

export function slotOptions(
    caster: BattleParticipant | null,
    spellLevel: number,
    rules: Pick<Ruleset, 'system'>
): SlotOption[] {
    const slots = caster?.spellcasting?.spellSlots;

    if (!caster || !slots || !casterPicksSlot(caster, rules) || spellLevel < 1)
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
                    ruleSystemOf(rules).magic.resource?.poolLabel?.(key) ??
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
    return !spellNeedsSlot(level) || !caster || free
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
    rules: Pick<Ruleset, 'system'>
): boolean =>
    !!caster &&
    casterPicksSlot(caster, rules) &&
    !casterUsesUniversalSlot(caster) &&
    !free &&
    level > 0 &&
    slotOptions(caster, level, rules).length === 0;

export function spellSlotCostLabel(
    spell: BookSpell,
    opts: { free: boolean; universal: boolean; chosen?: LogLine }
): LogLine | null {
    if (!spellNeedsSlot(spell.level)) return null;

    if (opts.free) return textRef('battleWizards.flow.cost.free');

    if (opts.chosen)
        return textRef('battleWizards.flow.cost.chosen', { slot: opts.chosen });

    return opts.universal
        ? textRef('battleWizards.flow.cost.universal')
        : textRef('battleWizards.flow.cost.level', {
              level: spellLevelRoman(spell.level),
          });
}
