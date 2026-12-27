import { castResourceOf } from '@/lib/utils/battle/spell/pay/resource';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

export const casterPicksSlot = (
    caster: BattleParticipant,
    rules: Pick<Ruleset, 'system'>
): boolean => castResourceOf(rules, caster)?.picksSlot(caster) ?? false;
