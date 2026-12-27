// A base with no action uses plays the same with a section as without one
import { describe, expect, it, vi } from 'vitest';

import { d20Setup } from '../economy-parity/kit';
import { CORE_MOVES } from '../economy-parity/moves';
import { playBattle } from '../economy-parity/random';
import { spellsOf } from '../magic-layers-parity/world';
import { randomSection } from './sections';

import '@/lib/test/install-systems';
import { D6POOL_RESOLVED } from '@/lib/__tests__/fixtures/d6pool/definition';
import { D6POOL_SERVER } from '@/lib/__tests__/fixtures/d6pool/server';
import { economyOf } from '@/lib/utils/battle/economy/access';
import { coreEconomy } from '@/lib/utils/battle/economy/core';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { Ruleset } from '@/lib/utils/rules/schema';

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

const play = (rules: Ruleset, seed: number) =>
    playBattle(
        {
            ...d20Setup('d6pool', 'srd-5.2', () => rules),
            // as in economy-parity: this base lacks the modifiers such a spell reads
            spells: () =>
                spellsOf('srd-5.2').filter(
                    (s) =>
                        !JSON.stringify(s.spellEffects).includes('grantAbilit')
                ),
            seeds: 1,
            die: 6,
            moves: CORE_MOVES,
        },
        seed,
        {}
    );

describe('a d6pool base with an action budgets section', () => {
    it('ignores it', async () => {
        for (const seed of [1, 2, 3]) {
            const own = {
                ...DEFAULT_RULES,
                actionBudgets: randomSection(seed),
            };

            expect(economyOf(own)).toBe(coreEconomy);
            expect(await play(own, seed)).toEqual(
                await play(DEFAULT_RULES, seed)
            );
        }
    });
});
