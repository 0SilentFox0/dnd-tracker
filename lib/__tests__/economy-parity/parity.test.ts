// How actions are spent today, on the three rule bases that have an action economy
import { describe, expect, it, vi } from 'vitest';

import { packRules } from '../magic-layers-parity/world';
import { d20Setup } from './kit';
import { CORE_MOVES } from './moves';
import type { SystemSetup } from './random';
import { sameAsRecorded } from './record';
import { missingIn, printCounts } from './required';
import { WFRP_SETUP } from './wfrp';

import '@/lib/test/install-systems';
import '@/lib/server/systems/registry';

vi.mock('@/lib/db', async () => ({
    prisma: (await import('../magic-layers-parity/db')).prisma,
}));

const d20 = (name: string, pack: 'srd-5.2' | 'heroes-homm'): SystemSetup => ({
    ...d20Setup(name, pack, () => packRules(pack)),
    seeds: 200,
    moves: CORE_MOVES,
});

describe('the action economy', () => {
    it('is spent as recorded', async () => {
        const totals = await sameAsRecorded('recorded', [
            d20('dnd5e', 'srd-5.2'),
            d20('homm', 'heroes-homm'),
            WFRP_SETUP,
        ]);

        printCounts(totals);

        // a shortened run while developing does not reach every case
        if (!process.env.ECONOMY_PARITY_SEEDS)
            expect(missingIn(totals)).toEqual([]);
    }, 600_000);
});
