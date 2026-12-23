import { expect, it } from 'vitest';

import { CONDITION_LIMITS } from '@/lib/constants/battle';
import { MAX_EXHAUSTION } from '@/systems/d20/constants/exhaustion';

it('the core stores and sums every exhaustion level the d20 rules know', () => {
    expect(MAX_EXHAUSTION).toBeLessThanOrEqual(CONDITION_LIMITS.levels);
});
