import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    requireCampaignDM: vi.fn(),
    notFound: vi.fn(() => {
        throw new Error('NEXT_NOT_FOUND');
    }),
}));

vi.mock('@/lib/server/campaigns/access', () => ({
    requireCampaignDM: mocks.requireCampaignDM,
}));
vi.mock('next/navigation', () => ({ notFound: mocks.notFound }));
vi.mock('@/components/content-import/compendium/CompendiumImport', () => ({
    CompendiumImport: () => null,
}));

import CompendiumPage from '../page';

const open = (key: string) => {
    mocks.requireCampaignDM.mockResolvedValue({
        campaign: { rules: { system: { key } } },
    });

    return CompendiumPage({ params: Promise.resolve({ id: 'c1' }) });
};

beforeEach(() => vi.clearAllMocks());

describe('DM compendium page (server)', () => {
    it.each(['dnd5e', 'homm'])('%s opens the import', async (key) => {
        const el = (await open(key)) as ReactElement<{ campaignId: string }>;

        expect(el.props.campaignId).toBe('c1');
    });

    it('is not found for a system without compendium adapters', async () => {
        await expect(open('wfrp')).rejects.toThrow('NEXT_NOT_FOUND');
    });

    it('leaves the access check first', async () => {
        mocks.requireCampaignDM.mockRejectedValue(new Error('NEXT_REDIRECT'));

        await expect(
            CompendiumPage({ params: Promise.resolve({ id: 'c1' }) })
        ).rejects.toThrow('NEXT_REDIRECT');
        expect(mocks.notFound).not.toHaveBeenCalled();
    });
});
