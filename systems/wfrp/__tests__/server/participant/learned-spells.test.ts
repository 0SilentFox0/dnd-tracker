import { describe, expect, it, vi } from 'vitest';

import { fakeModule } from '@/lib/test/fake-modules';

const findMany = vi.fn();

fakeModule('@/lib/db', () => ({ prisma: { spell: { findMany } } }));

import { wfrpLearnedSpells } from '@/systems/wfrp/server/participant/learned-spells';

const lore = (id: string, list: string) => ({
    id,
    name: id,
    abilities: [
        {
            id: 'a',
            trigger: { event: 'passive' },
            effects: [{ kind: 'wfrpSpellList', spellLists: [list] }],
        },
    ],
});

const spells = [
    ...Array.from({ length: 13 }, (_, i) => ({
        id: `e${i}`,
        level: 1,
        lists: ['School of Embers'],
    })),
    { id: 'g1', level: 1, lists: ['School of Gloam'] },
    { id: 'x', level: 1, lists: [] },
];

const featsById = {
    embers: lore('embers', 'School of Embers'),
    gloam: lore('gloam', 'School of Gloam'),
    plain: { id: 'plain', name: 'plain', abilities: [] },
} as never;

const run = (talents: Record<string, number>, known: string[] = ['k']) =>
    wfrpLearnedSpells({
        character: {
            id: 'c',
            campaignId: 'camp',
            characteristics: { talents },
        } as never,
        knownSpells: known,
        context: { spells, featsById } as never,
    });

describe('wfrpLearnedSpells', () => {
    it('Lore Casting (Embers) grants all 13 spells of the list', async () => {
        const out = await run({ embers: 1 });

        expect(out.knownSpells).toEqual([
            'k',
            ...Array.from({ length: 13 }, (_, i) => `e${i}`),
        ]);
        expect(out.schoolMastery).toEqual({});
    });

    it('two talents union without duplicates; rank 2 does not duplicate', async () => {
        const out = await run({ embers: 2, gloam: 1 }, ['e0']);

        expect(out.knownSpells).toHaveLength(14);
        expect(new Set(out.knownSpells).size).toBe(14);
    });

    it('no talents: input returned without any query', async () => {
        const out = await run({});

        expect(out.knownSpells).toEqual(['k']);
        expect(findMany).not.toHaveBeenCalled();
    });

    it('talents without list effects leave known spells unchanged', async () => {
        expect((await run({ plain: 1 })).knownSpells).toEqual(['k']);
    });

    it('without a battle context the spells are queried', async () => {
        findMany.mockResolvedValue([{ id: 's', lists: ['School of Gloam'] }]);

        const out = await wfrpLearnedSpells({
            character: {
                id: 'c',
                campaignId: 'camp',
                characteristics: { talents: { gloam: 1 } },
            } as never,
            knownSpells: [],
            context: { featsById } as never,
        });

        expect(out.knownSpells).toEqual(['s']);
    });

    it('an empty context spell list (loadCharacterContext shape) still queries', async () => {
        findMany.mockResolvedValue([{ id: 's2', lists: ['School of Gloam'] }]);

        const out = await wfrpLearnedSpells({
            character: {
                id: 'c',
                campaignId: 'camp',
                characteristics: { talents: { gloam: 1 } },
            } as never,
            knownSpells: [],
            context: { spells: [], featsById } as never,
        });

        expect(out.knownSpells).toEqual(['s2']);
    });
});
