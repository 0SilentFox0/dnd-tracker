import { removeEffects, returnSide } from '@/lib/utils/battle/conditions/query';
import type { BattleParticipant } from '@/types/battle';

export function restoreCharm(p: BattleParticipant): BattleParticipant {
    const freed = removeEffects(p, (e) => !!e.charmOrigin).participant;

    // older snapshots carry the return apart from the charm
    const { charmReturn } = p.battleData;

    return charmReturn ? returnSide(freed, charmReturn) : freed;
}
