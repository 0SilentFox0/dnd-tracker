import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeModule } from '@/lib/test/fake-modules';

fakeModule('@/lib/db', () => ({
    prisma: {
        artifact: { findMany: vi.fn() },
        artifactSet: { findMany: vi.fn() },
        characterInventory: { findMany: vi.fn() },
    },
}));

import { loadArtifactReference } from '@/lib/cache/artifact-reference';
import { prisma } from '@/lib/db';

const ability = {
    id: 'a',
    name: 'Сила',
    trigger: { event: 'passive' },
    effects: [{ kind: 'damageBonus', filter: { kind: 'melee' }, percent: 10 }],
};

describe('довідник артефактів', () => {
    beforeEach(() => {
        vi.mocked(prisma.artifact.findMany).mockResolvedValue([
            {
                id: 'a1',
                name: 'Меч',
                icon: null,
                rarity: 'rare',
                slot: 'weapon',
                description: 'd',
                abilities: [ability],
                setId: 's1',
            },
            {
                id: 'a2',
                name: 'Щит',
                icon: null,
                rarity: null,
                slot: 'shield',
                description: null,
                abilities: [],
                setId: null,
            },
            {
                id: 'a3',
                name: 'Шолом',
                slot: 'helm',
                abilities: [],
                setId: 's1',
            },
            {
                id: 'a4',
                name: 'Амулет',
                slot: 'neck',
                abilities: [],
                setId: 's1',
            },
        ] as never);
        vi.mocked(prisma.artifactSet.findMany).mockResolvedValue([
            {
                id: 's1',
                name: 'Набір',
                icon: null,
                description: null,
                abilities: [ability],
            },
        ] as never);
        vi.mocked(prisma.characterInventory.findMany).mockResolvedValue([
            { equipped: { weapon: 'a1' }, character: { name: 'Боромир' } },
            { equipped: null, character: { name: 'Гімлі' } },
        ] as never);
    });

    it('показує, хто носить артефакт, і вільні як null', async () => {
        const { artifacts } = await loadArtifactReference('c');

        expect(artifacts[0]).toMatchObject({
            id: 'a1',
            holderName: 'Боромир',
            setName: 'Набір',
            effects: [
                expect.objectContaining({
                    then: [
                        [
                            expect.objectContaining({
                                key: 'summary.effects.damageBonus',
                            }),
                        ],
                    ],
                }),
            ],
        });
        expect(artifacts[1]).toMatchObject({
            id: 'a2',
            holderName: null,
            setName: null,
        });
    });

    it('сет: бонуси та назви артефактів за алфавітом', async () => {
        const { sets } = await loadArtifactReference('c');

        expect(sets[0].artifactNames).toEqual(['Амулет', 'Меч', 'Шолом']);
        expect(sets[0].bonuses).toEqual([
            expect.objectContaining({
                then: [
                    [
                        expect.objectContaining({
                            key: 'summary.effects.damageBonus',
                        }),
                    ],
                ],
            }),
        ]);
    });
});
