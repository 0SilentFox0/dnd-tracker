import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
    update: vi.fn(),
    findUniqueOrThrow: vi.fn(),
    findMembers: vi.fn(),
    publishToUsers: vi.fn(),
    safePusherTrigger: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/db', () => ({
    prisma: {
        campaign: {
            update: m.update,
            findUniqueOrThrow: m.findUniqueOrThrow,
        },
        campaignMember: { findMany: m.findMembers },
        $transaction: (run: (tx: unknown) => unknown) => run({}),
    },
}));
vi.mock('@/lib/server/campaigns/lock', () => ({
    lockCampaignRow: async () => [{ id: 'c1' }],
}));
vi.mock('next/server', () => ({ after: (fn: () => unknown) => void fn() }));
vi.mock('@/lib/pusher/server', () => ({ pusherServer: {} }));
vi.mock('@/lib/pusher/safe-trigger', () => ({
    safePusherTrigger: m.safePusherTrigger,
}));

import {
    advanceGameClock,
    publishGameClock,
    restMinutesOf,
    tickGameClock,
} from '../game-clock';

import { GAME_CLOCK_EVENT, notifyChannelName } from '@/lib/pusher/channels';
import { withCampaignRuntimeWrite } from '@/lib/server/content/write';
import { afterContentCommit } from '@/lib/server/content/write-context';

const NO_SCALES = { scales: { list: [] } };

describe('game clock', () => {
    beforeEach(() => vi.clearAllMocks());

    it('restMinutesOf: short 60, long 480, others 0', () => {
        expect(restMinutesOf('short')).toBe(60);
        expect(restMinutesOf('long')).toBe(480);
        expect(restMinutesOf('close')).toBe(0);
        expect(restMinutesOf('session')).toBe(0);
    });

    it('advanceGameClock increments and returns the new value', async () => {
        m.update.mockResolvedValue({ gameMinutes: 90 });

        const db = { campaign: { update: m.update } } as never;

        await expect(advanceGameClock(db, 'c1', 30)).resolves.toBe(90);
        expect(m.update).toHaveBeenCalledWith({
            where: { id: 'c1' },
            data: { gameMinutes: { increment: 30 } },
            select: { gameMinutes: true },
        });
    });

    it('advanceGameClock with 0 only reads', async () => {
        m.findUniqueOrThrow.mockResolvedValue({ gameMinutes: 5 });

        const db = {
            campaign: { findUniqueOrThrow: m.findUniqueOrThrow, update: m.update },
        } as never;

        await expect(advanceGameClock(db, 'c1', 0)).resolves.toBe(5);
        expect(m.update).not.toHaveBeenCalled();
    });

    it('publishGameClock sends the delta to every member', async () => {
        m.findMembers.mockResolvedValue([{ userId: 'dm' }, { userId: 'p1' }]);
        m.safePusherTrigger.mockResolvedValue(undefined);

        await publishGameClock('c1', 600);

        expect(m.safePusherTrigger).toHaveBeenCalledTimes(2);
        expect(m.safePusherTrigger).toHaveBeenCalledWith(
            expect.anything(),
            notifyChannelName('p1'),
            GAME_CLOCK_EVENT,
            { campaignId: 'c1', gameMinutes: 600 },
            expect.anything()
        );
        expect(m.safePusherTrigger).toHaveBeenCalledWith(
            expect.anything(),
            notifyChannelName('dm'),
            GAME_CLOCK_EVENT,
            expect.anything(),
            expect.anything()
        );
    });

    it('tickGameClock does nothing for 0 and advances plus publishes otherwise', async () => {
        m.update.mockResolvedValue({ gameMinutes: 60 });
        m.findMembers.mockResolvedValue([{ userId: 'dm' }]);
        m.safePusherTrigger.mockResolvedValue(undefined);

        m.findUniqueOrThrow.mockResolvedValue({ gameMinutes: 7 });

        await expect(tickGameClock('c1', 0, NO_SCALES)).resolves.toBe(7);
        expect(m.update).not.toHaveBeenCalled();
        expect(m.safePusherTrigger).not.toHaveBeenCalled();

        await expect(tickGameClock('c1', 60, NO_SCALES)).resolves.toBe(60);
        expect(m.update).toHaveBeenCalledTimes(1);
        expect(m.safePusherTrigger).toHaveBeenCalledTimes(1);
    });

    describe('inside a write of the campaign', () => {
        beforeEach(() => {
            m.update.mockResolvedValue({ gameMinutes: 60 });
            m.findMembers.mockResolvedValue([{ userId: 'dm' }]);
            m.safePusherTrigger.mockResolvedValue(undefined);
        });

        it('publishes once, after the commit', async () => {
            await withCampaignRuntimeWrite('c1', async () => {
                await tickGameClock('c1', 60, NO_SCALES);

                expect(m.safePusherTrigger).not.toHaveBeenCalled();
            });

            expect(m.safePusherTrigger).toHaveBeenCalledTimes(1);
        });

        it('publishes nothing when the write rolls back', async () => {
            await expect(
                withCampaignRuntimeWrite('c1', async () => {
                    await tickGameClock('c1', 60, NO_SCALES);

                    throw new Error('rolled back');
                })
            ).rejects.toThrow('rolled back');

            expect(m.update).toHaveBeenCalledTimes(1);
            expect(m.safePusherTrigger).not.toHaveBeenCalled();
        });

        it('a caller that already waits for the commit publishes once too', async () => {
            await withCampaignRuntimeWrite('c1', async () =>
                afterContentCommit(() => publishGameClock('c1', 60))
            );

            expect(m.safePusherTrigger).toHaveBeenCalledTimes(1);
        });
    });
});
