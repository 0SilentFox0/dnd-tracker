import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/server/systems/registry';
import { prisma } from '@/lib/db';
import { assertNotInActiveBattle } from '@/lib/server/characters/battle-lock';
import { lockCharacters } from '@/lib/server/characters/lock';
import { ContentError } from '@/lib/server/content/errors';
import { writeCharacterLog } from '@/lib/server/systems/kit';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';
import { AILMENTS_MAX } from '@/systems/wfrp/rules/spell-state';
import { settlePending } from '@/systems/wfrp/server/pending-handler';
import { grantCorruptionIn } from '@/systems/wfrpcorruption/server/handler';

vi.mock('@/lib/db', () => ({
    prisma: { $transaction: vi.fn(), character: { update: vi.fn() } },
}));
vi.mock('@/lib/server/characters/battle-lock', () => ({
    assertNotInActiveBattle: vi.fn(),
}));
vi.mock('@/lib/server/characters/lock', () => ({ lockCharacters: vi.fn() }));
vi.mock('@/lib/server/characters/log', () => ({ writeCharacterLog: vi.fn() }));
vi.mock('@/systems/wfrpcorruption/server/handler', async (orig) => ({
    ...(await orig<object>()),
    grantCorruptionIn: vi.fn(),
}));

type Gate = Parameters<typeof settlePending>[0];

const db = vi.mocked(prisma, true);

const gate = {
    access: {
        userId: 'u1',
        campaign: { id: 'camp', rules: { system: { key: 'wfrp' } } },
    },
    character: { id: 'c1', status: 'active' },
} as unknown as Gate;

const lockWith = (pending: object | undefined, characteristics: object = {}) =>
    vi.mocked(lockCharacters).mockResolvedValue(
        new Map([
            [
                'c1',
                {
                    id: 'c1',
                    resources: pending
                        ? { wfrpPending: pending, other: 1 }
                        : {},
                    experience: 0,
                    characteristics,
                },
            ],
        ]) as unknown as Awaited<ReturnType<typeof lockCharacters>>
    );

const written = () =>
    db.character.update.mock.calls[0][0].data as {
        characteristics: {
            corruption?: { points: number };
            downtime?: { ailments: { kind: string }[] };
        };
        resources: Record<string, unknown>;
    };

beforeEach(() => {
    vi.resetAllMocks();
    db.$transaction.mockImplementation(((fn: (tx: unknown) => unknown) =>
        fn(db)) as never);
});

describe('settlePending', () => {
    it('409 when no group of the system settles anything', async () => {
        const foreign = {
            ...gate,
            access: {
                ...gate.access,
                campaign: { id: 'camp', rules: { system: { key: 'dnd5e' } } },
            },
        } as unknown as Gate;

        await expect(settlePending(foreign)).rejects.toMatchObject({
            message: WFRP_ERRORS.CORRUPTION_UNSUPPORTED,
            status: 409,
        });
        expect(db.$transaction).not.toHaveBeenCalled();
    });

    it('does nothing for an empty queue', async () => {
        lockWith(undefined);

        expect(await settlePending(gate)).toEqual({
            corruption: 0,
            ailments: 0,
        });
        expect(db.character.update).not.toHaveBeenCalled();
    });

    it('rejects inside an active battle', async () => {
        lockWith({ corruption: 1 });
        vi.mocked(assertNotInActiveBattle).mockRejectedValue(
            new ContentError(WFRP_ERRORS.CORRUPTION_IN_BATTLE, 409)
        );

        await expect(settlePending(gate)).rejects.toMatchObject({
            status: 409,
        });
        expect(db.character.update).not.toHaveBeenCalled();
    });

    it('positive corruption goes through the grant path and clears the queue', async () => {
        lockWith({ corruption: 2 });
        vi.mocked(grantCorruptionIn).mockResolvedValue({
            corruption: { points: 5, mutations: [] },
            summary: { points: 2, total: 5, threshold: 9 },
        } as never);

        await settlePending(gate);

        expect(grantCorruptionIn).toHaveBeenCalledWith(
            gate,
            db,
            expect.anything(),
            { points: 2, reason: '' }
        );
        expect(written().characteristics.corruption?.points).toBe(5);
        expect(written().resources).toEqual({ other: 1 });
    });

    it('negative corruption purges without going below zero', async () => {
        lockWith(
            { corruption: -3 },
            { corruption: { points: 1, mutations: [] } }
        );

        await settlePending(gate);

        expect(grantCorruptionIn).not.toHaveBeenCalled();
        expect(written().characteristics.corruption?.points).toBe(0);
    });

    it('adds and cures ailments within the cap', async () => {
        const diseases = Array.from({ length: AILMENTS_MAX }, (_, i) => ({
            id: `d${i}`,
            kind: 'disease',
            daysLeft: 3,
            label: 'x',
        }));

        lockWith(
            {
                ailments: [
                    { kind: 'disease', op: 'cure' },
                    { kind: 'festering', op: 'inflict' },
                    { kind: 'festering', op: 'inflict' },
                ],
            },
            { downtime: { ailments: diseases } }
        );

        const r = await settlePending(gate);

        const list = written().characteristics.downtime?.ailments ?? [];

        expect(r.ailments).toBe(3);
        expect(list).toHaveLength(AILMENTS_MAX);
        expect(list.filter((a) => a.kind === 'festering')).toHaveLength(1);
        expect(list.filter((a) => a.kind === 'disease')).toHaveLength(
            AILMENTS_MAX - 1
        );
    });

    it('applies at most GRANT_MAX and keeps the remainder queued', async () => {
        lockWith({ corruption: 14 });
        vi.mocked(grantCorruptionIn).mockResolvedValue({
            corruption: { points: 10, mutations: [] },
            summary: { points: 10, total: 10, threshold: 9 },
        } as never);

        const r = await settlePending(gate);

        expect(grantCorruptionIn).toHaveBeenCalledWith(
            gate,
            db,
            expect.anything(),
            { points: 10, reason: '' }
        );
        expect(r.corruption).toBe(10);
        expect(written().resources).toEqual({
            other: 1,
            wfrpPending: { corruption: 4 },
        });
    });

    it('keeps the points queued while corruption is switched off, and settles the ailments', async () => {
        const corruption = { points: 3, mutations: [] };

        lockWith(
            {
                corruption: 2,
                ailments: [{ kind: 'festering', op: 'inflict' }],
            },
            { corruption }
        );

        const off = {
            ...gate,
            access: {
                ...gate.access,
                campaign: {
                    id: 'camp',
                    rules: {
                        system: { key: 'wfrp', modules: ['-wfrpcorruption'] },
                    },
                },
            },
        } as unknown as Gate;

        expect(await settlePending(off)).toEqual({
            corruption: 0,
            ailments: 1,
        });
        expect(grantCorruptionIn).not.toHaveBeenCalled();
        expect(written().characteristics.corruption).toEqual(corruption);
        expect(written().resources).toEqual({
            other: 1,
            wfrpPending: { corruption: 2 },
        });
    });

    it('logs a purge with its own marker and no grant row', async () => {
        lockWith(
            { corruption: -2 },
            { corruption: { points: 5, mutations: [] } }
        );

        await settlePending(gate);

        expect(grantCorruptionIn).not.toHaveBeenCalled();
        expect(vi.mocked(writeCharacterLog).mock.calls[0][1]).toMatchObject([
            { data: { settle: true, purged: 2, total: 3, ailments: 0 } },
        ]);
    });

    it('logs ailments only without points', async () => {
        lockWith({ ailments: [{ kind: 'festering', op: 'inflict' }] });

        await settlePending(gate);

        expect(vi.mocked(writeCharacterLog).mock.calls[0][1]).toMatchObject([
            { data: { settle: true, purged: 0, ailments: 1 } },
        ]);
    });

    it('does not re-log a positive grant without ailments', async () => {
        lockWith({ corruption: 2 });
        vi.mocked(grantCorruptionIn).mockResolvedValue({
            corruption: { points: 2, mutations: [] },
            summary: { points: 2, total: 2, threshold: 9 },
        } as never);

        await settlePending(gate);

        expect(writeCharacterLog).not.toHaveBeenCalled();
    });
});
