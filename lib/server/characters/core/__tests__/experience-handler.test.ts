import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeModule } from '@/lib/test/fake-modules';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const m = {
    findMany: vi.fn(),
    updateMany: vi.fn(
        async ({ where }: { where: { id: { in: string[] } } }) => ({
            count: where.id.in.length,
        })
    ),
    log: vi.fn(async () => ({ count: 1 })),
    locked: vi.fn(),
};

const tx = {
    $queryRaw: m.locked,
    character: { updateMany: m.updateMany },
    characterLog: { createMany: m.log },
};

fakeModule('@/lib/db', () => ({
    prisma: {
        character: { findMany: m.findMany },
        $transaction: (run: (t: unknown) => unknown) => run(tx),
    },
}));

import { awardExperience } from '../experience-handler';

const access = {
    userId: 'dm',
    campaign: {
        id: 'camp',
        rules: {
            ...DEFAULT_RULES,
            outOfCombat: { ...DEFAULT_RULES.outOfCombat, xp: true },
        },
    },
} as never;

const party = (xp: Record<string, number>) =>
    Object.entries(xp).map(([id, experience]) => ({
        id,
        experience,
        resources: {},
    }));

const award = (amount: number) =>
    awardExperience(access, {
        characterIds: ['a', 'b', 'c'],
        amount,
        split: false,
    });

describe('awardExperience', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        m.findMany.mockResolvedValue(party({ a: 0, b: 10, c: 500 }));
        m.locked.mockResolvedValue(party({ a: 0, b: 10, c: 500 }));
    });

    it('writes the whole party in one statement', async () => {
        await award(100);

        expect(m.updateMany.mock.calls).toEqual([
            [
                {
                    where: { id: { in: ['a', 'b', 'c'] }, campaignId: 'camp' },
                    data: { experience: { increment: 100 } },
                },
            ],
        ]);
    });

    it('heroes that would go below zero stop at zero', async () => {
        const { characters } = await award(-100);

        expect(m.updateMany.mock.calls).toEqual([
            [
                {
                    where: { id: { in: ['a', 'b'] }, campaignId: 'camp' },
                    data: { experience: 0 },
                },
            ],
            [
                {
                    where: { id: { in: ['c'] }, campaignId: 'camp' },
                    data: { experience: { increment: -100 } },
                },
            ],
        ]);
        expect(characters.map((c) => c.experience)).toEqual([0, 0, 400]);
    });

    it('totals come from the locked rows, not from the first read', async () => {
        m.locked.mockResolvedValue(party({ a: 0, b: 40, c: 500 }));

        const { characters } = await award(100);

        expect(characters.map((c) => c.experience)).toEqual([100, 140, 600]);
        expect(m.log).toHaveBeenCalledTimes(1);
    });

    it('a hero that disappeared undoes the award', async () => {
        m.updateMany.mockResolvedValueOnce({ count: 2 });

        await expect(award(100)).rejects.toMatchObject({ status: 400 });
        expect(m.log).not.toHaveBeenCalled();
    });
});
