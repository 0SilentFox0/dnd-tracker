import { participantStats } from '../combat/participant';
import { editionOf } from '../edition';
import { traitAttack } from './attack-profile';
import { traitEntries } from './read';

import {
    type ExtractedAttack,
    GRANTED_ATTACK_PREFIX,
    type Ruleset,
} from '@/lib/utils/battle/kit';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

export function wfrpGrantedAttacks(
    abilities: readonly ResolvedAbility[],
    holder: BattleParticipant,
    rules?: Ruleset
): ExtractedAttack[] {
    const stats =
        editionOf(rules).traitModel === 'canon'
            ? participantStats(holder)
            : undefined;

    return traitEntries(abilities).flatMap(({ ability, effect, index }) =>
        effect.kind === 'wfrpAttack'
            ? [
                  traitAttack(
                      `${GRANTED_ATTACK_PREFIX}${ability.source.id}:${index}`,
                      ability.name,
                      effect,
                      stats
                  ),
              ]
            : []
    );
}
