import { findFlags } from '@/lib/utils/battle/kit';
import type { BattleParticipant } from '@/types/battle';

export type PsychKey = 'fear' | 'hatred' | 'animosity';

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
