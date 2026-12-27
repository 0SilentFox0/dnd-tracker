import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { readActionFacts } from '@/lib/server/campaigns/rules/action-facts';

const db = vi.hoisted(() => ({
    abilities: [] as unknown[],
    multiUnits: 0,
    bonusSpells: 0,
}));

vi.mock('@/lib/db', () => ({
    prisma: {
        unit: {
            findMany: async () => [{ id: 'u', abilities: db.abilities }],
            count: async () => db.multiUnits,
        },
        spell: { count: async () => db.bonusSpells },
    },
}));

vi.mock('@/lib/server/campaigns/rules/campaign-abilities', () => ({
    campaignAbilities: async () => [],
}));

const ability = (event: string, effects: unknown[]) => ({
    id: 'a',
    name: 'A',
    trigger: { event },
    effects,
});

describe('readActionFacts', () => {
    it('finds nothing in an empty campaign', async () => {
        expect(await readActionFacts('c')).toEqual({
            multiattack: false,
            bonusContent: false,
            extraActions: false,
        });
    });

    it('reads creatures, spells and abilities', async () => {
        db.multiUnits = 1;
        db.abilities = [
            ability('bonusAction', [{ kind: 'grantAction', target: 'self' }]),
        ];

        expect(await readActionFacts('c')).toEqual({
            multiattack: true,
            bonusContent: true,
            extraActions: true,
        });
    });
});
