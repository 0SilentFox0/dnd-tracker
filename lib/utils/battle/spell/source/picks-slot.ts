import { spellNeedsSlot } from '@/lib/utils/battle/spell/source/slot';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';

export const casterPicksSlot = (
    caster: BattleParticipant,
    rules: Pick<Ruleset, 'system'>
): boolean => ruleSystemOf(rules).magic.resource?.picksSlot(caster) ?? false;

/** A system without a cast resource never asks for a slot */
export const castSpendsSlot = (
    level: number,
    rules: Pick<Ruleset, 'system'>
): boolean => spellNeedsSlot(level) && !!ruleSystemOf(rules).magic.resource;
