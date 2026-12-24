import { hasCreatureTrait, isSwarm } from './creature';

import { findFlags, type Ruleset } from '@/lib/utils/battle/kit';
import { editionOf } from '@/systems/wfrp/rules/edition';
import { wfrpState } from '@/systems/wfrp/rules/state';
import type { BattleParticipant } from '@/types/battle';

type PsychKey = 'fear' | 'hatred' | 'animosity';

/** `conditionImmunity` keys `fear`/`hatred`/`animosity` block one; `psychology` blocks all three; `all` blocks only Fear */
export function psychBlocked(
    ps: readonly BattleParticipant[],
    id: string,
    kind: PsychKey
): boolean {
    return findFlags([...ps], id, 'conditionImmunity').some((f) => {
        if (f.conditions === 'all') return kind === 'fear';

        const keys = f.conditions as readonly string[];

        return keys.includes(kind) || keys.includes('psychology');
    });
}

/** `rules` lets the canon trait model apply: a Swarm ignores psychology (p357) */
export function isPsychImmune(
    ps: BattleParticipant[],
    id: string,
    rules?: Ruleset
): boolean {
    if (psychBlocked(ps, id, 'fear')) return true;

    const p = ps.find((o) => o.basicInfo.id === id);

    if (!p) return false;

    // Belligerent: no Fear while the fighter holds Momentum (p358)
    if (hasCreatureTrait(p, 'belligerent') && wfrpState(p).momentum === true)
        return true;

    return editionOf(rules).traitModel === 'canon' && isSwarm(p);
}
