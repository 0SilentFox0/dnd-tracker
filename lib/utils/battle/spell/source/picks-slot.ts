import type { PricedSpell } from '@/lib/utils/battle/spell/pay/choice';
import { castResourceOf } from '@/lib/utils/battle/spell/pay/resource';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

export const casterPicksSlot = (
    caster: BattleParticipant,
    rules: Pick<Ruleset, 'system'>,
    spell: PricedSpell | null
): boolean => castResourceOf(rules, caster, spell)?.picksSlot(caster) ?? false;
