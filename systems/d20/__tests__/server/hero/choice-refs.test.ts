import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    race: vi.fn(),
    feats: vi.fn(async () => []),
    classes: vi.fn(async (_campaignId: string, _ids?: string[]) => []),
    spells: vi.fn(async (_args: unknown) => []),
}));

vi.mock('@/lib/db', () => ({
    prisma: {
        race: { findFirst: mocks.race },
        spell: { findMany: mocks.spells },
    },
}));
vi.mock('@/lib/cache/reference-data', () => ({
    getCachedClasses: mocks.classes,
    getCachedFeats: mocks.feats,
}));

import { loadChoiceRefs } from '@/systems/d20/server/hero/choice-refs';

describe('loadChoiceRefs feats', () => {
    beforeEach(() => vi.clearAllMocks());

    it('outside class mode feats load only for a race with a feat choice (Human Versatile)', async () => {
        mocks.race.mockResolvedValue({
            id: 'r',
            name: 'Human',
            choices: [
                {
                    id: 'versatile',
                    label: 'Versatile',
                    level: 1,
                    count: 1,
                    kind: 'feat',
                    featTypes: ['origin'],
                },
            ],
        });

        await loadChoiceRefs('c1', 'Human', { classMode: false });

        expect(mocks.feats).toHaveBeenCalled();
    });

    it('a race without feat choices does not touch feats', async () => {
        mocks.race.mockResolvedValue({ id: 'r', name: 'Elf', choices: [] });

        await loadChoiceRefs('c1', 'Elf', { classMode: false });

        expect(mocks.feats).not.toHaveBeenCalled();
    });
});

describe('loadChoiceRefs classes and spells', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.race.mockResolvedValue({ id: 'r', name: 'Elf', choices: [] });
    });

    const spellIds = () =>
        mocks.spells.mock.calls.map(
            ([args]) => (args as { where: { id?: unknown } }).where.id
        );

    it('named picks are read by id, nested ones too', async () => {
        await loadChoiceRefs('c1', 'Elf', {
            classMode: true,
            picked: [
                {
                    raceChoices: { cantrip: [{ id: 'light' }] },
                    classes: [
                        {
                            classId: 'bard',
                            level: 1,
                            choices: {
                                gift: [
                                    {
                                        id: 'feat',
                                        picks: { s: [{ id: 'sleep' }] },
                                    },
                                ],
                            },
                        },
                    ],
                },
            ],
        });

        const ids = ['light', 'bard', 'feat', 'sleep'];

        expect(mocks.classes).toHaveBeenCalledExactlyOnceWith('c1', ids);
        expect(spellIds()).toEqual([{ in: ids }]);
    });

    it('nothing picked reads no spell; a complete draft is measured against the whole library', async () => {
        await loadChoiceRefs('c1', 'Elf', { classMode: false, picked: [{}] });

        expect(mocks.spells).not.toHaveBeenCalled();

        await loadChoiceRefs('c1', 'Elf', { classMode: false });

        expect(spellIds()).toEqual([undefined]);
    });
});
