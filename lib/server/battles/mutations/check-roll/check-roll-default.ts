import { createCheckRollMutation } from './check-roll-mutation';

import { loadSummonPool } from '@/lib/server/battles/summon-pool';

export const checkRollMutation = createCheckRollMutation({
    loadPool: loadSummonPool,
});
