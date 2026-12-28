import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';

const hero = (id: string, knownSpells: string[]) => ({
    id,
    combatStats: { maxHp: 10 },
    spellcasting: { knownSpells, spellSlots: {} },
});

const HEROES: Record<string, ReturnType<typeof hero>> = {
    fighter: hero('fighter', []),
    mage: hero('mage', ['s']),
};

const findMany = vi.fn(async () => [{ id: 'fighter' }, { id: 'mage' }]);

vi.mock('@/lib/db', () => ({
    prisma: {
        campaign: { findUniqueOrThrow: async () => ({ maxLevel: 20 }) },
        character: { findMany },
    },
}));
vi.mock('@/lib/server/campaigns/rules/campaign-abilities', () => ({
    campaignAbilities: async () => [],
}));
vi.mock('@/lib/server/characters/core/read/sheet-handler', () => ({
    loadSheetCharacter: async (id: string) => ({ id }),
}));
vi.mock('@/lib/server/characters/participant', () => ({
    buildCharacterParticipant: async ({ id }: { id: string }) => ({
        participant: HEROES[id],
    }),
}));

const { readMagicFacts } = await import('../magic-facts');

describe('the example hero of a base that prices by weight', () => {
    it('is one who knows a spell', async () => {
        const facts = await readMagicFacts('c', WFRP_RULES);

        expect(facts.hero).toBe(HEROES.mage);
    });

    it('is the strongest when nobody knows one', async () => {
        findMany.mockResolvedValue([{ id: 'fighter' }]);

        const facts = await readMagicFacts('c', WFRP_RULES);

        expect(facts.hero).toBe(HEROES.fighter);
    });
});
