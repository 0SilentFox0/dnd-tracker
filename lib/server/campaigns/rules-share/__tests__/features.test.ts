import { beforeEach, describe, expect, it, vi } from 'vitest';

import { rulesActionsOf } from '../features';

const getCampaignPlan = vi.hoisted(() => vi.fn());

vi.mock('@/lib/server/billing/entitlements', () => ({ getCampaignPlan }));

const campaign = { id: 'c1', kind: 'campaign', demoOwnerId: null };

beforeEach(() => {
    getCampaignPlan.mockReset().mockResolvedValue('legend');
});

describe('rulesActionsOf', () => {
    it('offers both on a plan with the assistant', async () => {
        await expect(rulesActionsOf(campaign)).resolves.toEqual({
            exchange: true,
            describe: true,
        });
    });

    it('keeps the exchange without the assistant and in a template', async () => {
        await expect(
            rulesActionsOf({ ...campaign, kind: 'template' })
        ).resolves.toEqual({ exchange: true, describe: false });

        getCampaignPlan.mockResolvedValue('free');

        await expect(rulesActionsOf(campaign)).resolves.toEqual({
            exchange: true,
            describe: false,
        });
    });

    it('offers nothing in a demo copy', async () => {
        await expect(
            rulesActionsOf({ ...campaign, demoOwnerId: 'u1' })
        ).resolves.toEqual({ exchange: false, describe: false });
    });
});
