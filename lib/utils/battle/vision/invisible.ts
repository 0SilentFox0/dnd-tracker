import { ParticipantSide } from '@/lib/constants/battle';
import { hasCondition } from '@/lib/utils/battle/conditions/query';
import { isRevealed } from '@/lib/utils/battle/vision/sight';
import type { BattleParticipant } from '@/types/battle';

/** Drawn for the DM and its owner only: invisible, and no spell has revealed it */
export const isUnseenInvisible = (
    p: BattleParticipant,
    participants: BattleParticipant[]
): boolean => hasCondition(p, 'invisible') && !isRevealed(participants, p);

/**
 * An enemy the party may strike at by name wherever it stands: nobody is told whether shade, fog or a mode hides it too, as
 * a refusal would tell. The lists and the server both ask here. The DM's creatures strike at what the DM sees.
 */
export const isBlindTarget = (
    striker: BattleParticipant,
    target: BattleParticipant,
    participants: BattleParticipant[]
): boolean =>
    striker.basicInfo.side === ParticipantSide.ALLY &&
    target.basicInfo.side !== ParticipantSide.ALLY &&
    isUnseenInvisible(target, participants);
