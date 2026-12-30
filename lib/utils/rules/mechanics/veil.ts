import { scaleIdsOf } from '@/lib/utils/rules/scales/conflicts';
import { scaleVeil, strictestVeil } from '@/lib/utils/rules/scales/label';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { ResolvedAbility } from '@/types/abilities';

/** Who may read the name of a mechanic: it follows the most hidden scale it works with */
export function mechanicVeil(
    rules: Ruleset,
    ability: ResolvedAbility | undefined
): 'dm' | 'allies' | 'all' {
    // a mechanic nobody can look up stays with the DM
    if (!ability) return 'dm';

    const { source } = ability;

    if (source?.type === 'scale') return scaleVeil(rules, source.id);

    return strictestVeil(rules, [...scaleIdsOf(ability)]) ?? 'all';
}
