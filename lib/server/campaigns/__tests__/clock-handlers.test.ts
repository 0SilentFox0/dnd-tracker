import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
    requireDM: vi.fn(),
    requireCampaignAccess: vi.fn(),
    readGameClock: vi.fn(),
    tickGameClock: vi.fn(),
}));

vi.mock('@/lib/utils/api/api-auth', () => ({
    requireDM: m.requireDM,
    requireCampaignAccess: m.requireCampaignAccess,
}));
vi.mock('@/lib/server/campaigns/game-clock', () => ({
    readGameClock: m.readGameClock,
    tickGameClock: m.tickGameClock,
}));

import { advanceClockHandler, getClockHandler } from '../clock-handlers';

import { errorResponse } from '@/lib/utils/api/response/api-response';

const rules = { scales: { list: [] } };

const req = (body: unknown) =>
    new Request('http://x', {
        method: 'POST',
        body: JSON.stringify(body),
        headers: { 'content-type': 'application/json' },
    });

describe('clock handlers', () => {
    beforeEach(() => vi.clearAllMocks());

    it('GET returns the clock for a member', async () => {
        m.requireCampaignAccess.mockResolvedValue({ isDM: false });
        m.readGameClock.mockResolvedValue(42);

        const res = await getClockHandler('c1');

        expect(await res.json()).toEqual({ gameMinutes: 42 });
    });

    it('POST by a player is 403 and does not tick', async () => {
        m.requireDM.mockResolvedValue(errorResponse('forbidden', 403));

        const res = await advanceClockHandler(req({ minutes: 10 }), 'c1');

        expect(res.status).toBe(403);
        expect(m.tickGameClock).not.toHaveBeenCalled();
    });

    it('POST by the DM advances', async () => {
        m.requireDM.mockResolvedValue({ campaign: { rules } });
        m.tickGameClock.mockResolvedValue(70);

        const res = await advanceClockHandler(req({ minutes: 10 }), 'c1');

        expect(await res.json()).toEqual({ gameMinutes: 70 });
        expect(m.tickGameClock).toHaveBeenCalledWith('c1', 10, rules);
    });

    it.each([0, -5, 1.5, 43201])('POST minutes %s is 400', async (minutes) => {
        m.requireDM.mockResolvedValue({ isDM: true });

        const res = await advanceClockHandler(req({ minutes }), 'c1');

        expect(res.status).toBe(400);
        expect(m.tickGameClock).not.toHaveBeenCalled();
    });
});
