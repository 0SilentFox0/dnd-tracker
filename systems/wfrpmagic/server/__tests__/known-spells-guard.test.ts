import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeModule } from '@/lib/test/fake-modules';

const featFind = vi.fn();

const spellFind = vi.fn();

fakeModule('@/lib/db', () => ({
    prisma: { feat: { findMany: featFind }, spell: { findMany: spellFind } },
}));

import {
    type Characteristics,
    DEFAULT_CHARACTERISTICS,
} from '@/systems/wfrp/rules/characteristics/keys';
import { guardWfrpKnownSpells } from '@/systems/wfrpmagic/server/known-spells-guard';

const minorGift = {
    id: 'minor-gift',
    abilities: [
        {
            id: 'a1',
            trigger: { event: 'passive' },
            effects: [
                {
                    kind: 'wfrpSpellPick',
                    spellLists: ['Cantrips'],
                    count: 3,
                    xp: 'petty',
                },
            ],
        },
    ],
};

const hero: Characteristics = {
    ...DEFAULT_CHARACTERISTICS,
    talents: { 'minor-gift': 1 },
};

const run = (current: string[], next: string[], characteristics = hero) =>
    guardWfrpKnownSpells({
        campaignId: 'camp',
        characteristics,
        current,
        next,
    });

beforeEach(() => {
    featFind.mockResolvedValue([minorGift]);
    spellFind.mockResolvedValue(
        ['p1', 'p2', 'p3', 'p4'].map((id) => ({ id, lists: ['Cantrips'] }))
    );
});

describe('guardWfrpKnownSpells', () => {
    it('lets a player take three petty spells', async () => {
        await expect(run([], ['p1', 'p2', 'p3'])).resolves.toBeUndefined();
    });

    it('answers 409 for the 4th petty spell', async () => {
        await expect(
            run(['p1', 'p2', 'p3'], ['p1', 'p2', 'p3', 'p4'])
        ).rejects.toMatchObject({ status: 409 });
    });

    it('answers 409 for a hero without the talent', async () => {
        featFind.mockResolvedValue([]);

        await expect(run([], ['p1'], DEFAULT_CHARACTERISTICS)).rejects.toMatchObject({
            status: 409,
        });
    });
});
