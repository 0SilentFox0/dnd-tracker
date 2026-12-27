// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RulesForm } from '../RulesForm';

import { mockMatchMedia } from '@/components/ui/__tests__/match-media';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

enableRealIntl();

import '@/components/systems/registry';
import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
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
    useUpdateCampaignRules: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

describe('RulesForm (en)', () => {
    beforeEach(() => mockMatchMedia(false));

    afterEach(cleanup);

    it('renders module sections in English without raw keys', async () => {
        await renderWithIntl(
            <QueryClientProvider
                client={
                    new QueryClient({
                        defaultOptions: { queries: { enabled: false } },
                    })
                }
            >
                <ConfirmProvider>
                    <RulesForm campaignId="c1" title="T" />
                </ConfirmProvider>
            </QueryClientProvider>,
            {
                locale: 'en',
                namespaces: [
                    'common',
                    'validation',
                    'rules',
                    'rulesBuilder',
                    'rulesHeroScaling',
                    'rulesDeathSaves',
                    'rulesInspiration',
                    'gameTerms',
                    'battleTerms',
                ],
            }
        );

        expect(screen.getByLabelText('Base HP levels')).toBeTruthy();
        expect(
            screen.getAllByRole('switch', { name: 'Enabled' }).length
        ).toBeGreaterThan(0);
        expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy();
        expect(screen.getByText(/Changes apply to new battles/)).toBeTruthy();
        expect(document.body.textContent).not.toMatch(/rules\./);
    });
});
