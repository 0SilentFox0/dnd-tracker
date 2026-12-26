import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';

export const damageModelStamp = (
    rules: Ruleset
): Pick<BattleParticipant['abilities'], 'damageModel'> => {
    const damageModel = ruleSystemOf(rules).participant?.damageModel;

    return damageModel ? { damageModel } : {};
};
