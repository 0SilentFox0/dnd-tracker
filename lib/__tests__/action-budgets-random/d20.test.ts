// Random action budgets on the d20 base: budgets stay in range, turns go on, undo gives back
import { describe, it, vi } from 'vitest';

import { randomFights } from './fights';

import '@/lib/test/install-systems';
import '@/lib/server/systems/registry';
import { parseRules } from '@/lib/utils/rules/schema';

vi.mock('@/lib/db', async () => ({
    prisma: (await import('../magic-layers-parity/db')).prisma,
}));

describe('random action budgets on d20', () => {
    it('hold their invariants', async () => {
        await randomFights('d20', 'srd-5.2', () =>
        parseRules({
            system: { key: 'd20' },
            outOfCombat: { persistResources: true },
        }));
    }, 300_000);
});
