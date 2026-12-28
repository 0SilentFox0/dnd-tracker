import { REST_EVENTS } from '@/lib/utils/rules/scales/constants';
import type { RecoveryEvent } from '@/lib/utils/rules/scales/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { isInstalled } from '@/lib/utils/rules/systems/lookup';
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

/** Scale recovery events of a rest these rules never hold */
export function missingRestEvents(rules: Ruleset): RecoveryEvent[] {
    // a base just picked in the draft may still be on its way
    if (!isInstalled(rules.system)) return [];

    const { kinds } = restKindsOf(rules);

    return (['short', 'long'] as const)
        .filter((kind) => !kinds.includes(kind))
        .map((kind) => REST_EVENTS[kind]);
}
