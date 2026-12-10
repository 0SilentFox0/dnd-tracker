// @vitest-environment happy-dom
import {
    cleanup,
    fireEvent,
    screen,
    waitFor,
    within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RuleGroupPage } from '../RuleGroupPage';
import { RulesBuilderProvider } from '../RulesBuilder';
import { RulesDashboard } from '../RulesDashboard';

import '@/components/systems/registry';
import { mockMatchMedia } from '@/components/ui/__tests__/match-media';
import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const save = vi.fn().mockResolvedValue(DEFAULT_RULES);

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
    usePathname: () => '/rules/survival',
    useSearchParams: () => new URLSearchParams(),
    notFound: () => {
        throw new Error('notFound');
    },
}));
vi.mock('@/lib/hooks/campaigns/useRemoveCustomCondition', () => ({
    useRemoveCustomCondition: () => ({
        remove: vi.fn(),
        isPending: false,
        usage: null,
        closeUsage: vi.fn(),
    }),
}));
vi.mock('@/lib/hooks/campaigns/useCampaignModules', () => ({
    useCampaignModules: () => ({
        toggles: [],
        toggle: vi.fn(),
        isPending: false,
    }),
}));
vi.mock('@/lib/hooks/campaigns/useCampaignRules', () => ({
    useCampaignRules: () => ({ data: DEFAULT_RULES, isLoading: false }),
    useUpdateCampaignRules: () => ({ mutateAsync: save, isPending: false }),
}));

beforeEach(() => {
    mockMatchMedia(false);
    save.mockClear();
});

afterEach(cleanup);

const renderBuilder = (ui: React.ReactNode) =>
    renderWithConfirm(
        <RulesBuilderProvider campaignId="c1">{ui}</RulesBuilderProvider>
    );

const openMorale = () =>
    fireEvent.click(screen.getByRole('button', { name: 'rulesMorale.label' }));

describe('RulesDashboard', () => {
    it('lists group cards linking to their pages and hides empty groups', () => {
        renderBuilder(<RulesDashboard />);

        const combat = screen.getByRole('link', {
            name: /rules\.groups\.combat/,
        });

        expect(combat).toHaveAttribute('href', '/campaigns/c1/dm/rules/combat');
        expect(
            screen.getByRole('link', { name: /rules\.groups\.advanced/ })
        ).toBeTruthy();
    });

    it('search narrows to matching rules with links into their subgroup', () => {
        renderBuilder(<RulesDashboard />);

        fireEvent.change(screen.getByRole('searchbox'), {
            target: { value: 'morale' },
        });

        const results = document.querySelector<HTMLElement>(
            '[data-slot="rules-results"]'
        );

        const links = within(results as HTMLElement).getAllByRole('link');

        expect(links.length).toBeGreaterThan(0);
        expect(links[0]?.getAttribute('href')).toContain(
            '/campaigns/c1/dm/rules/survival?section='
        );
    });

    it('says so when nothing matches', () => {
        renderBuilder(<RulesDashboard />);

        fireEvent.change(screen.getByRole('searchbox'), {
            target: { value: 'zzzzqqq' },
        });

        expect(screen.getByText('rules.builder.noResults')).toBeTruthy();
    });
});

describe('RuleGroupPage', () => {
    it('shows the subgroup menu and the save bar only after a change; cancel reverts', () => {
        renderBuilder(<RuleGroupPage group="survival" />);

        expect(
            screen.getByRole('navigation', { name: 'rules.builder.menu' })
        ).toBeTruthy();
        expect(
            screen.queryByRole('button', { name: 'common.actions.save' })
        ).toBeNull();

        openMorale();
        fireEvent.click(
            screen.getByRole('switch', { name: 'rulesMorale.enabled' })
        );

        expect(
            screen.getByRole('button', { name: 'common.actions.save' })
        ).toBeTruthy();

        fireEvent.click(
            screen.getByRole('button', { name: 'common.actions.cancel' })
        );

        expect(
            screen.queryByRole('button', { name: 'common.actions.save' })
        ).toBeNull();
    });

    it('save sends the changed section', async () => {
        renderBuilder(<RuleGroupPage group="survival" />);

        openMorale();
        fireEvent.click(
            screen.getByRole('switch', { name: 'rulesMorale.enabled' })
        );
        fireEvent.click(
            screen.getByRole('button', { name: 'common.actions.save' })
        );

        await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
        expect(save.mock.calls[0]?.[0]).toHaveProperty('morale');
    });

    it('notes an item that depends on a switched-off rule and links to it', () => {
        renderBuilder(<RuleGroupPage group="world" />);

        const notes = document.querySelector<HTMLElement>(
            '[data-slot="rules-dependencies"]'
        );

        expect(notes).not.toBeNull();
        expect(within(notes as HTMLElement).getByRole('link')).toHaveAttribute(
            'href',
            '/campaigns/c1/dm/rules/world?section=outOfCombat'
        );

        fireEvent.click(
            screen.getByRole('switch', {
                name: 'rules.sections.outOfCombat.persistResources',
            })
        );

        expect(
            document.querySelector('[data-slot="rules-dependencies"]')
        ).toBeNull();
    });

    it('404s for a group the composition does not have', () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined);

        expect(() =>
            renderBuilder(<RuleGroupPage group={'nope' as never} />)
        ).toThrow('notFound');
    });
});
