import type { PricedSpell } from './choice';

import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { RuleSystemMagicResource } from '@/lib/utils/rules/systems/types';

/** What the base makes pay for this spell, past the campaign's payment; undefined: as any other spell */
export function ownPayOf(
    rules: Pick<Ruleset, 'system'>,
    spell: PricedSpell | null
): RuleSystemMagicResource | undefined {
    if (!spell) return undefined;

    return ruleSystemOf(rules).magic.ownPay?.({
        id: spell.id,
        level: spell.level,
        casting: spell.definition?.casting ?? spell.casting,
    });
}
