// Random action budgets on the homm base: budgets stay in range, turns go on, undo gives back
import { describe, it, vi } from 'vitest';

import { packRules } from '../magic-layers-parity/world';
import { randomFights } from './fights';

import '@/lib/test/install-systems';
import '@/lib/server/systems/registry';

vi.mock('@/lib/db', async () => ({
    prisma: (await import('../magic-layers-parity/db')).prisma,
}));

describe('random action budgets on homm', () => {
    it('hold their invariants', async () => {
        await randomFights('homm', 'heroes-homm', () => packRules('heroes-homm'));
    }, 300_000);
});
