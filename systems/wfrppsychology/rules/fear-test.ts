import { skillTarget } from '../characteristics/derive';
import { participantChars } from '../combat/participant';
import { conditionLevel } from '../conditions/levels';
import { coolTarget } from '../percentile/psych-test';
import { wfrpState } from '../state';
import { isAfraid } from './fear';
import { hasTalent } from './talents';

import { inPlay } from '@/lib/utils/battle/kit';
import type { BattleParticipant } from '@/types/battle';

/** War Leader (p128): an ally lifted by the leader's Leadership tests Fear with it, while the leader is up, not Broken and not Afraid */
export function fearTestBase(
    p: BattleParticipant,
    field: readonly BattleParticipant[]
): number {
    const leader = field.find(
        (o) => o.basicInfo.id === wfrpState(p).fearTestBy
    );

    const leadership =
        leader &&
        hasTalent(leader, 'warLeader') &&
        inPlay(leader) &&
        conditionLevel(leader, 'broken') === 0 &&
        !isAfraid(leader)
            ? skillTarget(participantChars(leader), 'leadership')?.target
            : undefined;

    return leadership ?? coolTarget(p);
}
