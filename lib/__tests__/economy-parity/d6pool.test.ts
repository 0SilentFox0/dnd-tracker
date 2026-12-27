// A base of its own makes the same requests: how its actions are spent today
import { describe, expect, it, vi } from 'vitest';

import { spellsOf } from '../magic-layers-parity/world';
import { d20Setup } from './kit';
import { CORE_MOVES } from './moves';
import { sameAsRecorded } from './record';
import { missingIn, printCounts } from './required';

import '@/lib/test/install-systems';
import { D6POOL_RESOLVED } from '@/lib/__tests__/fixtures/d6pool/definition';
import { D6POOL_SERVER } from '@/lib/__tests__/fixtures/d6pool/server';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

vi.mock('@/lib/db', async () => ({
    prisma: (await import('../magic-layers-parity/db')).prisma,
}));

vi.mock('@/lib/utils/rules/systems/lookup', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    ruleSystemOf: () => D6POOL_RESOLVED,
    ruleSystemByKey: () => D6POOL_RESOLVED,
    allConditionRestacks: () => [],
}));

vi.mock('@/lib/server/systems/lookup', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    systemServerOf: () => D6POOL_SERVER,
    systemBattleOperation: () => undefined,
}));

describe('the action economy of a d6pool base', () => {
    it('is spent as recorded', async () => {
        const totals = await sameAsRecorded('d6pool.recorded', [
            {
                ...d20Setup('d6pool', 'srd-5.2', () => DEFAULT_RULES),
                // a 5e spell that grants an ability reads modifiers this base does not have
                spells: () =>
                    spellsOf('srd-5.2').filter(
                        (s) =>
                            !JSON.stringify(s.spellEffects).includes(
                                'grantAbilit'
                            )
                    ),
                seeds: 50,
                die: 6,
                moves: CORE_MOVES,
            },
        ]);

        printCounts(totals);

        if (!process.env.ECONOMY_PARITY_SEEDS)
            expect(missingIn(totals)).toEqual([]);
    }, 600_000);
});
