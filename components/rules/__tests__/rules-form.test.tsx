// @vitest-environment happy-dom
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { RulesForm } from '../RulesForm';

import '@/components/ui/__tests__/match-media';
import '@/components/systems/registry';
import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const mutateAsync = vi.fn().mockResolvedValue(DEFAULT_RULES);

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
    useUpdateCampaignRules: () => ({ mutateAsync, isPending: false }),
}));

describe('RulesForm', () => {
    it('disabling item rules locks the limit and saves only that section', async () => {
        renderWithConfirm(<RulesForm campaignId="c1" title="T" />);

        expect(
            screen.getByLabelText('rules.sections.items.attunementLimit')
        ).not.toBeDisabled();

        fireEvent.click(
            screen.getByRole('switch', {
                name: 'rules.sections.items.enabled',
            })
        );

        expect(
            screen.getByLabelText('rules.sections.items.attunementLimit')
        ).toBeDisabled();

        fireEvent.click(
            screen.getByRole('button', { name: 'common.actions.save' })
        );

        await vi.waitFor(() =>
            expect(mutateAsync).toHaveBeenCalledWith({
                items: { enabled: false, attunementLimit: 3 },
                _base: { items: expect.any(String) },
            })
        );
    });
});
