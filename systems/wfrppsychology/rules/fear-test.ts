import { isAfraid } from '@/systems/wfrppsychology/rules/fear';

import { inPlay } from '@/lib/utils/battle/kit';
import type { BattleParticipant } from '@/types/battle';
import { conditionLevel, coolTarget, hasTalent, participantChars, skillTarget } from '@/systems/wfrp/rules/public';
import {
    psychologyState,
    withPsychologyState,
} from '@/systems/wfrppsychology/rules/state';

export const markWarLeader = (
    ally: BattleParticipant,
    leader: BattleParticipant
): BattleParticipant =>
    hasTalent(leader, 'warLeader')
        ? withPsychologyState(ally, { fearTestBy: leader.basicInfo.id })
        : ally;

/** War Leader (p128): an ally lifted by the leader's Leadership tests Fear with it, while the leader is up, not Broken and not Afraid */
export function fearTestBase(
    p: BattleParticipant,
    field: readonly BattleParticipant[]
): number {
    const leader = field.find(
        (o) => o.basicInfo.id === psychologyState(p).fearTestBy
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
