import { ParticipantSourceType } from '@/lib/constants/battle';
import { CONTROLLED_BY_DM } from '@/lib/constants/characters';
import type { BattleParticipant } from '@/types/battle';

export const controlledByDm = (p: BattleParticipant, dmUserId: string | null) =>
    p.basicInfo.controlledBy === CONTROLLED_BY_DM ||
    (dmUserId !== null && p.basicInfo.controlledBy === dmUserId);

export const isRealPlayer = (p: BattleParticipant, dmUserId: string | null) =>
    p.basicInfo.sourceType === ParticipantSourceType.CHARACTER &&
    !controlledByDm(p, dmUserId);
