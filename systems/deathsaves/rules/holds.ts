import { deathSavesOf } from './state';

import { isRegenDowned } from '@/lib/utils/battle/damage/regen-guard';
import { isDying } from '@/lib/utils/battle/kit';
import type { BattleParticipant } from '@/types/battle';

export const deathSavesHoldsOn = (p: BattleParticipant): boolean =>
    (isDying(p) && !deathSavesOf(p)?.stable) || isRegenDowned(p);
