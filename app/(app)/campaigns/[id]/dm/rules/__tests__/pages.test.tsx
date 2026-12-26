import { beforeEach, describe, expect, it, vi } from 'vitest';

const { requireCampaignDM, redirect, notFound } = vi.hoisted(() => ({
    requireCampaignDM: vi.fn(),
    redirect: vi.fn((url: string) => {
        throw new Error(`redirect:${url}`);
    }),
    notFound: vi.fn(() => {
        throw new Error('notFound');
    }),
}));

vi.mock('next/navigation', () => ({ redirect, notFound }));
vi.mock('@/lib/server/campaigns/access', () => ({ requireCampaignDM }));
vi.mock('@/components/rules/builder/RulesDashboard', () => ({
    RulesDashboard: () => null,
}));
vi.mock('@/components/rules/builder/RuleGroupPage', () => ({
    RuleGroupPage: () => null,
}));

import DMRuleGroupPage from '../[group]/page';
import DMRulesPage from '../page';

beforeEach(() => {
    requireCampaignDM.mockReset().mockResolvedValue({});
    redirect.mockClear();
});

const dashboard = (query: Record<string, string>) =>
    DMRulesPage({
        params: Promise.resolve({ id: 'c1' }),
        searchParams: Promise.resolve(query),
    });

describe('/dm/rules', () => {
    it('renders the dashboard without a legacy param', async () => {
        await expect(dashboard({})).resolves.toBeTruthy();
        expect(requireCampaignDM).toHaveBeenCalledWith('c1');
    });

    it.each([
        ['deathSaves', '/campaigns/c1/dm/rules/survival?section=deathSaves'],
        ['system', '/campaigns/c1/dm/rules/advanced?section=system'],
        ['actions', '/campaigns/c1/dm/rules/combat?section=actions'],
    ])('redirects the old ?section=%s', async (section, target) => {
        await expect(dashboard({ section })).rejects.toThrow(
            `redirect:${target}`
        );
    });

    it('also understands ?tab= and ignores unknown sections', async () => {
        await expect(dashboard({ tab: 'deathSaves' })).rejects.toThrow(
            'redirect:'
        );
        await expect(dashboard({ section: 'nope' })).resolves.toBeTruthy();
    });

    it('stops a non-DM before anything renders', async () => {
        requireCampaignDM.mockRejectedValue(new Error('forbidden'));

        await expect(dashboard({})).rejects.toThrow('forbidden');
    });
});

describe('/dm/rules/[group]', () => {
    const group = (g: string) =>
        DMRuleGroupPage({ params: Promise.resolve({ id: 'c1', group: g }) });

    it('404s for an unknown group without touching access', async () => {
        await expect(group('nope')).rejects.toThrow('notFound');
    });

    it('requires the DM for a known group', async () => {
        requireCampaignDM.mockRejectedValue(new Error('forbidden'));

        await expect(group('combat')).rejects.toThrow('forbidden');

        requireCampaignDM.mockResolvedValue({});

        await expect(group('combat')).resolves.toBeTruthy();
    });
});
