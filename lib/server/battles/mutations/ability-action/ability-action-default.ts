import { createAbilityActionMutation } from './ability-action-mutation';

import { loadSummonPool } from '@/lib/server/battles/summon-pool';

export const abilityActionMutation = createAbilityActionMutation({
    loadPool: loadSummonPool,
});
