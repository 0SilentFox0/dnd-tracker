import { createBonusActionMutation } from './bonus-action-mutation';

import { loadSummonPool } from '@/lib/server/battles/summon-pool';

export const bonusActionMutation = createBonusActionMutation({
    loadPool: loadSummonPool,
});
