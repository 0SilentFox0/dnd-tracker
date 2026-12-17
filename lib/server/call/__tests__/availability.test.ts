import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
    configured: vi.fn(),
    plan: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/server/call/livekit', () => ({ isCallConfigured: m.configured }));
vi.mock('@/lib/server/billing/entitlements', () => ({
    getCampaignPlan: m.plan,
}));

import { callAvailability } from '../availability';

const campaign = { id: 'c1', kind: 'campaign', demoOwnerId: null };

beforeEach(() => {
    vi.clearAllMocks();
    m.configured.mockReturnValue(true);
});

describe('callAvailability', () => {
    it.each([
        ['free', { configured: true, voice: false, video: false }],
        ['hero', { configured: true, voice: true, video: false }],
        ['legend', { configured: true, voice: true, video: true }],
    ])('%s plan', async (plan, expected) => {
        m.plan.mockResolvedValue(plan);

        expect(await callAvailability(campaign)).toEqual(expected);
        expect(m.plan).toHaveBeenCalledWith('c1');
    });

    it('is all false and skips the plan read when unconfigured', async () => {
        m.configured.mockReturnValue(false);

        expect(await callAvailability(campaign)).toEqual({
            configured: false,
            voice: false,
            video: false,
        });
        expect(m.plan).not.toHaveBeenCalled();
    });

    it('is all false for a demo copy and a template', async () => {
        const off = { configured: false, voice: false, video: false };

        expect(await callAvailability({ ...campaign, demoOwnerId: 'u9' })).toEqual(off);
        expect(await callAvailability({ ...campaign, kind: 'template' })).toEqual(off);
        expect(m.plan).not.toHaveBeenCalled();
    });
});
