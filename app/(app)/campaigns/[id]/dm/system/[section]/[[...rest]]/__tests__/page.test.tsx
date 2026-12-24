import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    requireCampaignDM: vi.fn(),
    notFound: vi.fn(() => {
        throw new Error('NEXT_NOT_FOUND');
    }),
    redirect: vi.fn(() => {
        throw new Error('NEXT_REDIRECT');
    }),
    findEdit: vi.fn(),
    findMainSkill: vi.fn(),
    loadPrint: vi.fn(),
}));

vi.mock('@/lib/server/campaigns/access', () => ({
    requireCampaignDM: mocks.requireCampaignDM,
}));
vi.mock('next/navigation', () => ({
    notFound: mocks.notFound,
    redirect: mocks.redirect,
}));
vi.mock('@/systems/artifactsets/server/content/queries', async (orig) => ({
    ...(await orig<object>()),
    findArtifactSetForEdit: mocks.findEdit,
}));
vi.mock('@/systems/skilltrees/server/content/queries', async (orig) => ({
    ...(await orig<object>()),
    findMainSkillRow: mocks.findMainSkill,
}));
vi.mock('@/systems/skilltrees/server/content/print-data', () => ({
    loadSkillsPrint: mocks.loadPrint,
}));
vi.mock('@/components/systems/SystemDmPage', () => ({
    SystemDmPage: () => null,
}));

import DMSystemSectionPage from '../page';

import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const rulesOf = (key: string) => ({ ...DEFAULT_RULES, system: { key } });

const call = (section: string, rest?: string[]) =>
    DMSystemSectionPage({
        params: Promise.resolve({ id: 'c1', section, rest }),
    });

beforeEach(() => vi.clearAllMocks());

describe('DM system section page (server)', () => {
    it('renders the section of a composition that owns it', async () => {
        mocks.requireCampaignDM.mockResolvedValue({
            campaign: { rules: rulesOf('wfrp') },
        });

        const el = (await call('careers')) as ReactElement<
            Record<string, unknown>
        >;

        expect(el.props).toMatchObject({
            campaignId: 'c1',
            section: 'careers',
        });
    });

    it('is not found when the composition lacks the section', async () => {
        mocks.requireCampaignDM.mockResolvedValue({
            campaign: { rules: rulesOf('dnd5e') },
        });

        await expect(call('careers')).rejects.toThrow('NEXT_NOT_FOUND');
    });

    it('is not found for a sub-path of a section without sub-pages', async () => {
        mocks.requireCampaignDM.mockResolvedValue({
            campaign: { rules: rulesOf('wfrp') },
        });

        await expect(call('careers', ['new'])).rejects.toThrow(
            'NEXT_NOT_FOUND'
        );
    });

    it('resolves the new and edit views of a module with sub-pages', async () => {
        mocks.requireCampaignDM.mockResolvedValue({
            campaign: {
                rules: {
                    ...DEFAULT_RULES,
                    system: { key: 'dnd5e', modules: ['artifactsets'] },
                },
            },
        });

        const el = (await call('artifact-sets', ['new'])) as ReactElement<
            Record<string, unknown>
        >;

        expect(el.props.view).toEqual({ type: 'new' });

        mocks.findEdit.mockResolvedValue(null);

        await expect(call('artifact-sets', ['x'])).rejects.toThrow(
            'NEXT_NOT_FOUND'
        );
    });

    it('serves a page the module resolves without a menu section, only with the module', async () => {
        const at = new Date('2026-01-01T00:00:00.000Z');

        mocks.findMainSkill.mockResolvedValue({
            id: 'm1',
            createdAt: at,
            updatedAt: at,
        });
        mocks.requireCampaignDM.mockResolvedValue({
            campaign: { rules: rulesOf('homm') },
        });

        const el = (await call('main-skills', ['m1'])) as ReactElement<
            Record<string, unknown>
        >;

        expect(el.props.view).toEqual({ type: 'edit', id: 'm1' });

        mocks.requireCampaignDM.mockResolvedValue({
            campaign: { rules: rulesOf('dnd5e') },
        });

        await expect(call('main-skills', ['m1'])).rejects.toThrow(
            'NEXT_NOT_FOUND'
        );
    });

    it('sends a print view to the print address', async () => {
        mocks.loadPrint.mockResolvedValue({});
        mocks.requireCampaignDM.mockResolvedValue({
            campaign: { rules: rulesOf('homm') },
        });

        await expect(call('skills', ['print'])).rejects.toThrow(
            'NEXT_REDIRECT'
        );
        expect(mocks.redirect).toHaveBeenCalledWith(
            '/campaigns/c1/dm/print/skills'
        );
    });

    it('propagates a guard error', async () => {
        mocks.requireCampaignDM.mockRejectedValue(new Error('NEXT_REDIRECT'));

        await expect(call('careers')).rejects.toThrow('NEXT_REDIRECT');
    });
});
