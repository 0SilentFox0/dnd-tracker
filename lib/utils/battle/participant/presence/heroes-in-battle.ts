import { ParticipantSourceType } from '@/lib/constants/battle';
import type { BattleParticipant } from '@/types/battle';

const isHeroCopy = (p: BattleParticipant) =>
    p.basicInfo.sourceType === ParticipantSourceType.CHARACTER &&
    !p.basicInfo.isExtraTurnSlot;

/** A hero is in a battle once, dead or waiting in the reserve included. */
export const heroIdsIn = (participants: BattleParticipant[]): Set<string> =>
    new Set(participants.filter(isHeroCopy).map((p) => p.basicInfo.sourceId));

export const hasHeroOf = (
    participants: BattleParticipant[],
    newcomer: BattleParticipant
): boolean =>
    isHeroCopy(newcomer) &&
    heroIdsIn(participants).has(newcomer.basicInfo.sourceId);
