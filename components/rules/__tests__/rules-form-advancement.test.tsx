// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RulesForm } from '../RulesForm';

import '@/components/ui/__tests__/match-media';
import '@/components/systems/registry';
import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const mocks = vi.hoisted(() => ({ system: 'homm' }));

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
    useCampaignRules: () => ({
        data: { ...DEFAULT_RULES, system: { key: mocks.system } },
        isLoading: false,
    }),
    useUpdateCampaignRules: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

afterEach(cleanup);

describe('RulesForm advancement tab', () => {
    it('is offered for wfrp only', () => {
        mocks.system = 'wfrp';
        renderWithConfirm(<RulesForm campaignId="c1" title="T" />);

        expect(
            screen.getByRole('tab', {
                name: 'rules.mechanics.advancement.label',
            })
        ).toBeTruthy();

        cleanup();
        mocks.system = 'homm';
        renderWithConfirm(<RulesForm campaignId="c1" title="T" />);

        expect(
            screen.queryByRole('tab', {
                name: 'rules.mechanics.advancement.label',
            })
        ).toBeNull();
    });

    it('system sections come from the system ui; homm gets neither tab', () => {
        mocks.system = 'wfrp';
        renderWithConfirm(<RulesForm campaignId="c1" title="T" />);

        expect(
            screen.getByRole('tab', { name: 'rules.mechanics.tables.label' })
        ).toBeTruthy();

        cleanup();
        mocks.system = 'homm';
        renderWithConfirm(<RulesForm campaignId="c1" title="T" />);

        expect(
            screen.queryByRole('tab', { name: 'rules.mechanics.tables.label' })
        ).toBeNull();
        expect(
            screen.getByRole('tab', { name: 'rulesHeroScaling.label' })
        ).toBeTruthy();
    });
});
