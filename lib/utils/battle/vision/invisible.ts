import { hasCondition } from '@/lib/utils/battle/conditions/query';
import { isRevealed } from '@/lib/utils/battle/vision/sight';
import type { BattleParticipant } from '@/types/battle';

/** Drawn for the DM and its owner only: invisible, and no spell has revealed it */
export const isUnseenInvisible = (
    p: BattleParticipant,
    participants: BattleParticipant[]
): boolean => hasCondition(p, 'invisible') && !isRevealed(participants, p);
