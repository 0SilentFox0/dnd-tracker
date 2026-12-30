import { afterEach, describe, expect, it, vi } from 'vitest';

import { readLastCampaignRail } from '@/lib/server/campaigns/rail';

const mocks = vi.hoisted(() => ({
    cookies: {} as Record<string, string>,
    campaign: vi.fn(),
    system: vi.fn(),
    navState: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({
    cookies: async () => ({
        get: (name: string) =>
            name in mocks.cookies
                ? { value: mocks.cookies[name] }
                : undefined,
    }),
}));
vi.mock('@/lib/server/campaigns/access', () => ({
    getCampaignForLayout: mocks.campaign,
}));
vi.mock('@/lib/server/campaigns/pages/dashboard', () => ({
    readPlayerNavState: mocks.navState,
}));
vi.mock('@/lib/server/systems/campaign-system', () => ({
    systemOfCampaign: mocks.system,
}));
vi.mock('@/lib/i18n/locale/request-locale', () => ({
    getRequestLocale: () => Promise.resolve('en'),
}));
vi.mock('@/lib/i18n/translate/translator', () => ({
    getTranslator: () => Promise.resolve((key: string) => key),
}));

const campaign = (members: { role: string }[]) => ({
    demoOwnerId: null,
    kind: 'campaign',
    rules: { system: { key: 'd20' } },
    mapLibraryEnabled: false,
    acquaintancesEnabled: false,
    members,
});

const given = (id: string | undefined, role = 'dm') => {
    mocks.cookies = id === undefined ? {} : { 'campaign-rail-last': id };
    mocks.campaign.mockResolvedValue(campaign([{ role }]));
    mocks.system.mockResolvedValue({ key: 'd20' });
    mocks.navState.mockResolvedValue({ hasWorld: false });
};

afterEach(() => {
    vi.clearAllMocks();
});

describe('readLastCampaignRail', () => {
    it('builds the rail of a campaign the user is in, with the stored width', async () => {
        given('c1');
        mocks.cookies['campaign-rail-expanded'] = '1';

        const result = await readLastCampaignRail('u1');

        expect(result?.initialExpanded).toBe(true);
        expect(result?.rail).toMatchObject({
            campaignId: 'c1',
            isDM: true,
            notifyCampaignId: undefined,
        });
        expect(mocks.campaign).toHaveBeenCalledWith('c1', 'u1');
        expect(mocks.navState).not.toHaveBeenCalled();
    });

    it('gives a player the player rail', async () => {
        given('c1', 'player');

        const result = await readLastCampaignRail('u1');

        expect(result?.rail).toMatchObject({
            isDM: false,
            notifyCampaignId: 'c1',
        });
        expect(result?.initialExpanded).toBe(false);
    });

    it.each([
        ['no cookie', undefined],
        ['an empty value', ''],
        ['a malformed id', '../c1'],
        ['an oversized id', 'a'.repeat(65)],
    ])('reads nothing for %s', async (_name, id) => {
        given(id);

        expect(await readLastCampaignRail('u1')).toBeNull();
        expect(mocks.campaign).not.toHaveBeenCalled();
        expect(mocks.system).not.toHaveBeenCalled();
    });

    it('gives no rail for a deleted campaign', async () => {
        given('gone');
        mocks.campaign.mockResolvedValue(null);

        expect(await readLastCampaignRail('u1')).toBeNull();
    });

    it('gives no rail to a non-member', async () => {
        given('c2');
        mocks.campaign.mockResolvedValue(campaign([]));

        expect(await readLastCampaignRail('u1')).toBeNull();
        expect(mocks.navState).not.toHaveBeenCalled();
    });

    it('gives no rail for an unknown system or a failed read', async () => {
        given('c1');
        mocks.system.mockResolvedValue({ key: 'nope' });
        expect(await readLastCampaignRail('u1')).toBeNull();

        mocks.campaign.mockRejectedValue(new Error('db'));
        expect(await readLastCampaignRail('u1')).toBeNull();
    });
});
