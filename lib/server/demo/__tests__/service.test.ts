import { Prisma } from '@prisma/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DEMO_PROVISIONING_STATUS } from '@/lib/constants/campaign/campaigns';
import { DemoCopyForbiddenError } from '@/lib/server/demo/errors';
import {
    cleanupStaleDemoCopies,
    ensureDemoCopy,
    resetDemoCopy,
    touchDemoCopy,
} from '@/lib/server/demo/service';

const h = vi.hoisted(() => ({
    db: {
        campaign: {
            findUnique: vi.fn(),
            findMany: vi.fn(),
            update: vi.fn(),
            updateMany: vi.fn(),
        },
    },
    create: vi.fn(),
    build: vi.fn(),
    deleteRows: vi.fn(),
    invalidate: vi.fn(),
}));

vi.mock('@/lib/db', () => ({ prisma: h.db }));
vi.mock('@/lib/server/campaigns/lifecycle/create-campaign', () => ({
    createCampaignFromBundle: h.create,
}));
vi.mock('@/lib/server/demo/seed/build', () => ({
    buildDemoCampaign: h.build,
}));
vi.mock('@/lib/server/campaigns/lifecycle/delete-campaign-rows', () => ({
    deleteCampaignRows: h.deleteRows,
}));
vi.mock('@/lib/cache/campaign-list', () => ({
    invalidateCampaignLists: h.invalidate,
}));

const NOW = new Date('2026-12-05T12:00:00Z');

const p2002 = () =>
    new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'x',
        meta: { target: ['demoOwnerId'] },
    });

describe('demo copy service', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(NOW);
        vi.clearAllMocks();
        h.create.mockResolvedValue({ campaign: { id: 'c1' } });
        h.build.mockResolvedValue(undefined);
        h.db.campaign.update.mockResolvedValue({});
    });

    afterEach(() => vi.useRealTimers());

    describe('ensureDemoCopy', () => {
        it('creates the shell, builds once and activates', async () => {
            h.db.campaign.findUnique.mockResolvedValue(null);

            await expect(ensureDemoCopy('u1')).resolves.toEqual({
                campaignId: 'c1',
            });

            expect(h.create).toHaveBeenCalledTimes(1);
            expect(h.create.mock.calls[0][0]).toMatchObject({
                userId: 'u1',
                bundle: null,
                contentLocale: 'en',
                defaultAttacks: {
                    meleeName: expect.not.stringMatching(/[А-Яа-яІіЇї]/),
                    rangedName: expect.not.stringMatching(/[А-Яа-яІіЇї]/),
                },
                fields: {
                    demoOwnerId: 'u1',
                    status: DEMO_PROVISIONING_STATUS,
                },
            });
            expect(h.build).toHaveBeenCalledWith({
                campaignId: 'c1',
                userId: 'u1',
            });
            expect(h.db.campaign.update).toHaveBeenCalledWith({
                where: { id: 'c1' },
                data: { status: 'active' },
            });
        });

        it('returns a ready copy without building', async () => {
            h.db.campaign.findUnique.mockResolvedValue({
                id: 'c9',
                status: 'active',
                updatedAt: new Date(0),
            });

            await expect(ensureDemoCopy('u1')).resolves.toEqual({
                campaignId: 'c9',
            });

            expect(h.create).not.toHaveBeenCalled();
            expect(h.build).not.toHaveBeenCalled();
        });

        it('waits for a concurrent build after a unique clash', async () => {
            h.create.mockRejectedValue(p2002());
            h.db.campaign.findUnique
                .mockResolvedValueOnce(null)
                .mockResolvedValueOnce({
                    id: 'c2',
                    status: DEMO_PROVISIONING_STATUS,
                    updatedAt: new Date(NOW.getTime() - 1000),
                })
                .mockResolvedValueOnce({
                    id: 'c2',
                    status: DEMO_PROVISIONING_STATUS,
                    updatedAt: new Date(NOW.getTime() - 1000),
                })
                .mockResolvedValue({
                    id: 'c2',
                    status: 'active',
                    updatedAt: new Date(NOW.getTime() - 1000),
                });

            const promise = ensureDemoCopy('u1');

            await vi.advanceTimersByTimeAsync(3000);

            await expect(promise).resolves.toEqual({ campaignId: 'c2' });
            expect(h.build).not.toHaveBeenCalled();
        });

        it('gives up waiting after 30 s', async () => {
            h.create.mockRejectedValue(p2002());
            h.db.campaign.findUnique
                .mockResolvedValueOnce(null)
                .mockResolvedValue({
                    id: 'c2',
                    status: DEMO_PROVISIONING_STATUS,
                    updatedAt: new Date(NOW.getTime() - 1000),
                });

            const promise = ensureDemoCopy('u1');

            const assertion = expect(promise).rejects.toThrow();

            await vi.advanceTimersByTimeAsync(40_000);
            await assertion;
        });

        it('rebuilds a stale provisioning copy when the claim wins', async () => {
            h.db.campaign.findUnique.mockResolvedValue({
                id: 'c3',
                status: DEMO_PROVISIONING_STATUS,
                updatedAt: new Date(NOW.getTime() - 121_000),
            });
            h.db.campaign.updateMany.mockResolvedValue({ count: 1 });

            await expect(ensureDemoCopy('u1')).resolves.toEqual({
                campaignId: 'c3',
            });

            expect(h.create).not.toHaveBeenCalled();
            expect(
                h.db.campaign.updateMany.mock.calls[0][0].where
            ).toMatchObject({
                id: 'c3',
                status: DEMO_PROVISIONING_STATUS,
            });
            expect(h.build).toHaveBeenCalledTimes(1);
            expect(h.db.campaign.update).toHaveBeenLastCalledWith({
                where: { id: 'c3' },
                data: { status: 'active' },
            });
        });

        it('does not build when another caller claimed the stale row', async () => {
            h.db.campaign.findUnique
                .mockResolvedValueOnce({
                    id: 'c3',
                    status: DEMO_PROVISIONING_STATUS,
                    updatedAt: new Date(NOW.getTime() - 121_000),
                })
                .mockResolvedValueOnce({
                    id: 'c3',
                    status: DEMO_PROVISIONING_STATUS,
                    updatedAt: new Date(NOW.getTime() - 121_000),
                })
                .mockResolvedValue({
                    id: 'c3',
                    status: 'active',
                    updatedAt: NOW,
                });
            h.db.campaign.updateMany.mockResolvedValue({ count: 0 });

            const promise = ensureDemoCopy('u1');

            await vi.advanceTimersByTimeAsync(2000);

            await expect(promise).resolves.toEqual({ campaignId: 'c3' });
            expect(h.build).not.toHaveBeenCalled();
        });

        it('propagates a failed build and leaves the row to the stale claim', async () => {
            h.db.campaign.findUnique.mockResolvedValue(null);
            h.build.mockRejectedValue(new Error('boom'));

            await expect(ensureDemoCopy('u1')).rejects.toThrow('boom');

            expect(h.db.campaign.updateMany).not.toHaveBeenCalled();
        });
    });

    describe('resetDemoCopy', () => {
        it('rebuilds the owner copy', async () => {
            h.db.campaign.findUnique.mockResolvedValue({ demoOwnerId: 'u1' });
            h.db.campaign.updateMany.mockResolvedValue({ count: 1 });

            await resetDemoCopy({ campaignId: 'c1', userId: 'u1' });

            expect(h.build).toHaveBeenCalledWith({
                campaignId: 'c1',
                userId: 'u1',
            });
            expect(h.db.campaign.updateMany).toHaveBeenCalledWith({
                where: {
                    id: 'c1',
                    demoOwnerId: 'u1',
                    status: { not: DEMO_PROVISIONING_STATUS },
                },
                data: { status: DEMO_PROVISIONING_STATUS },
            });
            expect(h.db.campaign.update).toHaveBeenLastCalledWith({
                where: { id: 'c1' },
                data: { status: 'active' },
            });
        });

        it('waits instead of building when a build is already running', async () => {
            h.db.campaign.findUnique
                .mockResolvedValueOnce({ demoOwnerId: 'u1' })
                .mockResolvedValue({
                    id: 'c1',
                    status: 'active',
                    updatedAt: NOW,
                });
            h.db.campaign.updateMany.mockResolvedValue({ count: 0 });

            await resetDemoCopy({ campaignId: 'c1', userId: 'u1' });

            expect(h.build).not.toHaveBeenCalled();
        });

        it('ensure during a reset does not start a second build', async () => {
            h.db.campaign.findUnique.mockResolvedValue({
                id: 'c1',
                status: DEMO_PROVISIONING_STATUS,
                updatedAt: new Date(NOW.getTime() - 1000),
            });

            const promise = ensureDemoCopy('u1');

            const assertion = expect(promise).rejects.toThrow();

            await vi.advanceTimersByTimeAsync(40_000);
            await assertion;

            expect(h.build).not.toHaveBeenCalled();
            expect(h.db.campaign.updateMany).not.toHaveBeenCalled();
        });

        it('refuses a foreign copy', async () => {
            h.db.campaign.findUnique.mockResolvedValue({ demoOwnerId: 'u2' });

            await expect(
                resetDemoCopy({ campaignId: 'c1', userId: 'u1' })
            ).rejects.toBeInstanceOf(DemoCopyForbiddenError);
            expect(h.build).not.toHaveBeenCalled();
        });

        it('refuses a non-demo campaign', async () => {
            h.db.campaign.findUnique.mockResolvedValue({ demoOwnerId: null });

            await expect(
                resetDemoCopy({ campaignId: 'c1', userId: 'u1' })
            ).rejects.toBeInstanceOf(DemoCopyForbiddenError);
        });
    });

    describe('cleanupStaleDemoCopies', () => {
        it('deletes only copies idle past the threshold', async () => {
            h.db.campaign.findMany.mockResolvedValue([
                { id: 'a', dmUserId: 'u1' },
                { id: 'b', dmUserId: 'u2' },
            ]);

            await expect(cleanupStaleDemoCopies(NOW)).resolves.toEqual({
                deleted: 2,
                failed: 0,
            });

            const where = h.db.campaign.findMany.mock.calls[0][0].where;

            const cutoff = new Date(NOW.getTime() - 30 * 86_400_000);

            expect(where).toEqual({
                demoOwnerId: { not: null },
                OR: [
                    { demoSeenAt: { lt: cutoff } },
                    { demoSeenAt: null, createdAt: { lt: cutoff } },
                ],
            });
            expect(h.deleteRows).toHaveBeenCalledTimes(2);
            expect(h.invalidate).toHaveBeenCalled();
        });

        it('continues past a failing delete and still invalidates', async () => {
            h.db.campaign.findMany.mockResolvedValue([
                { id: 'a', dmUserId: 'u1' },
                { id: 'b', dmUserId: 'u2' },
            ]);
            h.deleteRows.mockRejectedValueOnce(new Error('fk'));
            vi.spyOn(console, 'error').mockImplementation(() => {});

            await expect(cleanupStaleDemoCopies(NOW)).resolves.toEqual({
                deleted: 1,
                failed: 1,
            });

            expect(h.deleteRows).toHaveBeenCalledTimes(2);
            expect(h.invalidate).toHaveBeenCalledWith(['u2']);
            expect(h.db.campaign.findMany.mock.calls[0][0].take).toBe(50);
        });

        it('stops between copies once the run gave up on it, and still invalidates', async () => {
            const abort = new AbortController();

            h.db.campaign.findMany.mockResolvedValue([
                { id: 'a', dmUserId: 'u1' },
                { id: 'b', dmUserId: 'u2' },
            ]);
            h.deleteRows.mockImplementationOnce(async () => abort.abort());

            await expect(
                cleanupStaleDemoCopies(NOW, undefined, abort.signal)
            ).rejects.toThrow();

            expect(h.deleteRows).toHaveBeenCalledOnce();
            expect(h.invalidate).toHaveBeenCalledWith(['u1']);
        });

        it('honours maxIdleDays', async () => {
            h.db.campaign.findMany.mockResolvedValue([]);

            await cleanupStaleDemoCopies(NOW, 0);

            expect(h.db.campaign.findMany.mock.calls[0][0].where.OR[0]).toEqual(
                { demoSeenAt: { lt: NOW } }
            );
        });
    });

    describe('touchDemoCopy', () => {
        it('writes at most once per day', async () => {
            h.db.campaign.updateMany.mockResolvedValue({ count: 0 });

            await touchDemoCopy('c1');

            expect(h.db.campaign.updateMany).toHaveBeenCalledWith({
                where: {
                    id: 'c1',
                    demoOwnerId: { not: null },
                    OR: [
                        { demoSeenAt: null },
                        {
                            demoSeenAt: {
                                lt: new Date(NOW.getTime() - 86_400_000),
                            },
                        },
                    ],
                },
                data: { demoSeenAt: NOW },
            });
        });
    });
});
