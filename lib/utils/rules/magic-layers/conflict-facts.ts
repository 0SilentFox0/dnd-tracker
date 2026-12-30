import type { MagicConflictFacts } from './conflicts';
import { rollBonusOf } from './roll';

import { topSlotLevel } from '@/lib/utils/battle/spell/pay/add-slots';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { isInstalled } from '@/lib/utils/rules/systems/lookup';
import type { MagicFacts } from '@/types/campaign/campaigns';

/** Undefined while the base just picked in the draft is still on its way */
export function magicConflictFacts(
    rules: Ruleset,
    facts: MagicFacts
): MagicConflictFacts | undefined {
    if (!isInstalled(rules.system)) return undefined;

    const { magic } = ruleSystemOf(rules);

    const hero = facts.hero;

    return {
        abilities: facts.abilities,
        lowestMaxHp: facts.lowestMaxHp,
        hasTable: !!magic.resource,
        rollBonus: hero ? rollBonusOf(rules, hero) : undefined,
        ...(hero && { top: topSlotLevel(hero.spellcasting.spellSlots) }),
    };
}
