import { beforeEach, describe, expect, it, vi } from 'vitest';

import { runCharacterOperation } from '@/lib/server/characters/operation-runner';
import { reviewOperation } from '@/lib/server/characters/operations/review';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const h = vi.hoisted(() => {
    const row = { status: 'pending', classes: [] as unknown[] };

    const drafts = {} as {
        kit?: () => Promise<(draft: { classes: unknown }) => unknown>;
    };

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

    return { row, tx, drafts, grant: vi.fn(async () => ({ skipped: [] })) };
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

vi.mock('@/lib/server/systems/registry', () => ({}));
vi.mock('@/lib/server/systems/lookup', async (orig) => ({
    ...(await orig<object>()),
    systemServerOf: () => ({ drafts: h.drafts }),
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
        h.row.classes = [{ classId: 'fighter' }];
        h.drafts.kit = async () => (draft) =>
            (draft.classes as unknown[]).length > 0 ? kit : null;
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
            },
            kit
        );
    });

    it('adds nothing when approved again', async () => {
        await approve();
        await approve();

        expect(h.grant).toHaveBeenCalledTimes(1);
    });

    it('does nothing without a kit, or in a system that gives none', async () => {
        h.row.classes = [];

        await approve();

        h.row.status = 'pending';
        h.row.classes = [{ classId: 'fighter' }];
        h.drafts.kit = undefined;

        await approve();

        expect(h.row.status).toBe('active');
        expect(h.grant).not.toHaveBeenCalled();
    });
});

describe('returning a draft', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        h.row.status = 'pending';
    });

    it('leaves no note on a hero approved while the return waited for the lock', async () => {
        h.tx.$queryRaw.mockImplementationOnce(async () => {
            h.row.status = 'active';

            return [];
        });

        await expect(
            runCharacterOperation(
                reviewOperation,
                { campaignId: 'camp', characterId: 'a', access },
                { action: 'return', note: 'fix it' }
            )
        ).rejects.toMatchObject({ status: 400 });
        expect(h.tx.character.update).not.toHaveBeenCalled();
    });
});
