import { collectModifiers } from '@/lib/utils/battle/kit';
import type { BattleParticipant } from '@/types/battle';

/** `wfrpNoFortune` on the bearer (usually a hostile grant) blocks every Fortune spend; Fate is untouched */
export const cannotSpendFortune = (p: BattleParticipant): boolean =>
    collectModifiers([p], p.basicInfo.id, { systemKind: 'wfrpNoFortune' })
        .entries.length > 0;
