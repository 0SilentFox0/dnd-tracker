import { describe, expect, it, vi } from 'vitest';

import { duel } from './fixtures';

import '@/lib/test/install-systems';
import { D6POOL_RESOLVED } from '@/lib/__tests__/fixtures/d6pool/definition';
import { playBattle } from '@/lib/workers/battle-sim/table';

vi.mock('@/lib/utils/rules/systems/lookup', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    ruleSystemOf: () => D6POOL_RESOLVED,
    ruleSystemByKey: () => D6POOL_RESOLVED,
    allConditionRestacks: () => [],
}));

describe('a simulated battle of a d6pool base', () => {
    it('plays to the end', async () => {
        expect((await playBattle(duel(), [], 2)).finished).toBe(true);
    });
});
