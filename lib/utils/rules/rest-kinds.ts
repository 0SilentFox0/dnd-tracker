import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { RestKind } from '@/lib/utils/rules/systems/types/rest';

/** The rests a campaign has; `shared`: the base has none, one long rest brings only mana back */
export function restKindsOf(rules: Ruleset): {
    kinds: readonly RestKind[];
    shared: boolean;
} {
    const own = ruleSystemOf(rules).rest.kinds;

    if (own?.length) return { kinds: own, shared: false };

    const { magicLayers, outOfCombat } = rules;

    const shared =
        magicLayers.payment === 'mana' &&
        outOfCombat.persistResources &&
        magicLayers.recovery.start === 'full';

    return { kinds: shared ? ['long'] : [], shared };
}
