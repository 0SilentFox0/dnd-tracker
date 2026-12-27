import { beforeEach, describe, expect, it, vi } from 'vitest';

import { rulesActionsOf } from '../features';

const getUserPlan = vi.hoisted(() => vi.fn());

vi.mock('@/lib/server/billing/entitlements', () => ({ getUserPlan }));

const campaign = { id: 'c1', kind: 'campaign', demoOwnerId: null, dmUserId: 'u1' };

beforeEach(() => {
    getUserPlan.mockReset().mockResolvedValue('legend');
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

        getUserPlan.mockResolvedValue('free');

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
