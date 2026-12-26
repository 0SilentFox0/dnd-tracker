// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RulesForm } from '../RulesForm';

import '@/components/systems/registry';
import { mockMatchMedia } from '@/components/ui/__tests__/match-media';
import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const mocks = vi.hoisted(() => ({ data: {} as object }));

mocks.data = { ...DEFAULT_RULES, items: { enabled: true, attunementLimit: 3 } };

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
    usePathname: () => '/rules',
    useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/lib/hooks/campaigns/rules/useRemoveCustomCondition', () => ({
    useRemoveCustomCondition: () => ({
        remove: vi.fn(),
        isPending: false,
        usage: null,
        closeUsage: vi.fn(),
    }),
}));
vi.mock('@/lib/hooks/campaigns/rules/useCampaignModules', () => ({
    useCampaignModules: () => ({
        toggles: [],
        toggle: vi.fn(),
        isPending: false,
    }),
}));
vi.mock('@/lib/hooks/campaigns/rules/useCampaignRules', () => ({
    useCampaignRules: () => ({ data: mocks.data, isLoading: false }),
    useUpdateCampaignRules: () => ({
        mutateAsync: vi.fn().mockResolvedValue(DEFAULT_RULES),
        isPending: false,
    }),
}));

beforeEach(() => mockMatchMedia(false));

afterEach(cleanup);

const render = () => renderWithConfirm(<RulesForm campaignId="c1" title="T" />);

const toggleItems = () =>
    fireEvent.click(
        screen.getByRole('switch', { name: 'rules.sections.items.enabled' })
    );

describe('RulesForm book layout', () => {
    it('lists the groups as table-of-contents headings', () => {
        render();

        for (const group of ['combat', 'survival', 'checks', 'heroes', 'world'])
            expect(
                screen.getByText(`rulesBuilder.groups.${group}`)
            ).toBeTruthy();
    });

    it('marks a changed section and resets it', () => {
        render();

        expect(
            screen.queryByRole('img', { name: 'rulesBuilder.page.changed' })
        ).toBeNull();

        toggleItems();

        expect(
            screen.getAllByRole('img', { name: 'rulesBuilder.page.changed' })
        ).toHaveLength(1);

        const resets = screen.getAllByRole('button', {
            name: /^rulesBuilder\.page\.resetSection/,
        });

        expect(resets).toHaveLength(2);

        fireEvent.click(resets[0]);

        expect(
            screen.queryByRole('img', { name: 'rulesBuilder.page.changed' })
        ).toBeNull();
        expect(
            screen.getByRole('switch', { name: 'rules.sections.items.enabled' })
        ).toBeChecked();
    });

    it('filter hides triggers but keeps the panels mounted', async () => {
        render();

        fireEvent.change(screen.getByRole('searchbox'), {
            target: { value: 'initiative' },
        });

        await waitFor(() =>
            expect(
                screen.queryByRole('tab', {
                    name: 'rules.mechanics.saves.label',
                })
            ).toBeNull()
        );

        expect(
            screen.getByRole('tab', {
                name: 'rules.mechanics.initiative.label',
            })
        ).toBeTruthy();
        expect(
            screen.getByLabelText('rulesHeroScaling.hpBaseLevels')
        ).toBeTruthy();
    });

    it('an invalid field in a filtered-out section reveals that section', async () => {
        render();

        fireEvent.change(screen.getByRole('searchbox'), {
            target: { value: 'initiative' },
        });

        await waitFor(() =>
            expect(
                screen.queryByRole('tab', { name: 'rulesHeroScaling.label' })
            ).toBeNull()
        );

        const cap = screen.getByLabelText(
            'rulesHeroScaling.hpBaseLevels'
        ) as HTMLInputElement;

        cap.setCustomValidity('bad');
        fireEvent.invalid(cap);

        await waitFor(() =>
            expect(cap.closest('[role="tabpanel"]')).toHaveAttribute(
                'data-state',
                'active'
            )
        );
    });
});
