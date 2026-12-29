import { actionLines } from './lines';

import { textRef } from '@/lib/i18n/translate/text-ref';
import { abilityLabel } from '@/lib/utils/abilities/build/resolve';
import { resolvedAbilitiesOf } from '@/lib/utils/abilities/engine/core/participants';
import { scaleIdsOf } from '@/lib/utils/rules/scales/conflicts';
import { scaleVeil, strictestVeil } from '@/lib/utils/rules/scales/label';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle/actions';
import type { LogLine } from '@/types/text';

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

/** Puts the mechanic that made the strike above the strike's own lines */
export function namedStrike(
    action: BattleAction,
    kind: 'struckBy' | 'freeStruckBy',
    by: {
        rules: Ruleset;
        owner: BattleParticipant | undefined;
        ability: Pick<ResolvedAbility, 'key' | 'name' | 'label'>;
    }
): BattleAction {
    const { rules, owner, ability } = by;

    const found =
        owner && resolvedAbilitiesOf(owner).find((a) => a.key === ability.key);

    const line: LogLine = textRef(`abilityText.log.${kind}`, {
        ability: abilityLabel(ability),
        name: owner?.basicInfo.name ?? action.actorName,
        veil: mechanicVeil(rules, found),
    });

    return { ...action, resultText: '', log: [line, ...actionLines(action)] };
}
