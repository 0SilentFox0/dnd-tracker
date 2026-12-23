import { beforeEach, describe, expect, it, vi } from 'vitest';

import { runCharacterOperation } from '@/lib/server/characters/operation-runner';
import { reviewOperation } from '@/lib/server/characters/operations/review';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const h = vi.hoisted(() => {
    const row = { status: 'pending', classes: [] as unknown[] };

    const tx = {
        $queryRaw: vi.fn(async () => []),
        character: {
            findUnique: vi.fn(async () => ({ ...row, campaignId: 'camp' })),
            update: vi.fn(async ({ data }: { data: { status?: string } }) => {
                row.status = data.status ?? row.status;

                return { id: 'a', status: row.status, reviewNote: null };
            }),
        },
    };

    return { row, tx, grant: vi.fn(async () => ({ skipped: [] })) };
});

const kit = { items: [{ artifact: 'srd_dagger', quantity: 1 }], gp: 5 };

vi.mock('@/lib/db', () => ({
    prisma: {
        ...h.tx,
        $transaction: (fn: (t: typeof h.tx) => unknown) => fn(h.tx),
    },
}));

vi.mock('@/lib/server/characters/kit/grant-kit', () => ({
    grantStartingKit: h.grant,
}));

vi.mock('@/lib/cache/reference-data', () => ({
    getCachedClasses: vi.fn(async () => []),
}));

vi.mock('@/lib/utils/characters/classes/classes-enabled', () => ({
    classesEnabled: () => true,
}));

vi.mock('@/lib/utils/characters/classes', () => ({
    classesById: () => ({
        fighter: {
            id: 'fighter',
            subclasses: [],
            features: [],
            choices: [
                {
                    id: 'kit',
                    label: 'Kit',
                    level: 1,
                    count: 1,
                    kind: 'option',
                    atCreation: true,
                    options: [{ id: 'a', name: 'A', kit }],
                },
            ],
        },
    }),
}));

vi.mock('@/lib/utils/characters/choices/class-choices', () => ({
    classChoiceDefs: (cls: { choices: unknown[] }) => cls.choices,
}));

const access = {
    userId: 'dm',
    isDM: true,
    campaign: { id: 'camp', rules: DEFAULT_RULES },
} as never;

const approve = () =>
    runCharacterOperation(
        reviewOperation,
        { campaignId: 'camp', characterId: 'a', access },
        { action: 'approve' }
    );

describe('approving a draft', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        h.row.status = 'pending';
        h.row.classes = [
            { classId: 'fighter', level: 1, choices: { kit: [{ id: 'a' }] } },
        ];
    });

    it('grants the picked kit once', async () => {
        await approve();

        expect(h.grant).toHaveBeenCalledTimes(1);
        expect(h.grant).toHaveBeenCalledWith(
            h.tx,
            {
                campaignId: 'camp',
                characterId: 'a',
                actorUserId: 'dm',
                classesEnabled: true,
            },
            kit
        );
    });

    it('adds nothing when approved again', async () => {
        await approve();
        await approve();

        expect(h.grant).toHaveBeenCalledTimes(1);
    });

    it('does nothing without a kit pick', async () => {
        h.row.classes = [{ classId: 'fighter', level: 1 }];

        await approve();

        expect(h.grant).not.toHaveBeenCalled();
    });
});
