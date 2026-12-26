import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import NewCampaignPage from '../page';

import { CampaignLimitNotice } from '@/components/campaigns/CampaignLimitNotice';
import { NewCampaignForm } from '@/components/campaigns/NewCampaignForm';

const status = vi.fn();

vi.mock('@/lib/auth', () => ({ getAuthUser: async () => ({ id: 'u1' }) }));
vi.mock('@/lib/server/campaigns/lifecycle/campaign-limit', () => ({
    getCampaignLimitStatus: (...args: unknown[]) => status(...args),
}));

type NoticeProps = Parameters<typeof CampaignLimitNotice>[0];

const render = async () => (await NewCampaignPage()) as ReactElement<NoticeProps>;

beforeEach(() => status.mockReset());

describe('/campaigns/new', () => {
    it('shows the form while the limit allows it', async () => {
        status.mockResolvedValue({ allowed: true, limit: 1, billing: false });

        expect((await render()).type).toBe(NewCampaignForm);
    });

    it('billing off: the one-campaign message, no plans link', async () => {
        status.mockResolvedValue({ allowed: false, limit: 1, billing: false });

        const element = await render();

        expect(element.type).toBe(CampaignLimitNotice);
        expect(element.props.message).toBe('errors.campaignLimit');
        expect(element.props.seePlansLabel).toBeUndefined();
    });

    it('billing on: plan limit text with the number and a plans link', async () => {
        status.mockResolvedValue({ allowed: false, limit: 5, billing: true });

        const { props } = await render();

        expect(props.message).toBe('errors.planLimit {"limit":5}');
        expect(props.seePlansLabel).toBeTruthy();
    });
});
