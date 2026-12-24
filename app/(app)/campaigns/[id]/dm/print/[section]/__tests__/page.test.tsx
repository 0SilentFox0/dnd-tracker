import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    requireCampaignDM: vi.fn(),
    notFound: vi.fn(() => {
        throw new Error('NEXT_NOT_FOUND');
    }),
    loadPrint: vi.fn(),
}));

vi.mock('@/lib/server/campaigns/access', () => ({
    requireCampaignDM: mocks.requireCampaignDM,
}));
vi.mock('next/navigation', () => ({
    notFound: mocks.notFound,
    redirect: vi.fn(),
}));
vi.mock('@/systems/skilltrees/server/content/print-data', () => ({
    loadSkillsPrint: mocks.loadPrint,
}));
vi.mock('@/components/systems/SystemDmPage', () => ({
    SystemDmPage: () => null,
}));

import PrintSystemSectionPage from '../page';

import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const inSystem = (key: string) =>
    mocks.requireCampaignDM.mockResolvedValue({
        campaign: { rules: { ...DEFAULT_RULES, system: { key } } },
    });

const print = (section: string) =>
    PrintSystemSectionPage({
        params: Promise.resolve({ id: 'c1', section }),
    });

beforeEach(() => vi.clearAllMocks());

describe('DM print page of a module section (server)', () => {
    it('renders the print view of the module that owns the section', async () => {
        const data = { campaignName: 'Ashan' };

        inSystem('homm');
        mocks.loadPrint.mockResolvedValue(data);

        const el = (await print('skills')) as ReactElement<
            Record<string, unknown>
        >;

        expect(mocks.loadPrint).toHaveBeenCalledWith('c1');
        expect(el.props).toMatchObject({
            campaignId: 'c1',
            section: 'skills',
            view: { type: 'print' },
            data,
        });
    });

    it('is not found when the composition lacks the module', async () => {
        inSystem('dnd5e');

        await expect(print('skills')).rejects.toThrow('NEXT_NOT_FOUND');
        expect(mocks.loadPrint).not.toHaveBeenCalled();
    });

    it('is not found for a section without a print view', async () => {
        inSystem('homm');

        await expect(print('skill-trees')).rejects.toThrow('NEXT_NOT_FOUND');
    });

    it('propagates the DM guard', async () => {
        mocks.requireCampaignDM.mockRejectedValue(new Error('NEXT_REDIRECT'));

        await expect(print('skills')).rejects.toThrow('NEXT_REDIRECT');
    });
});
