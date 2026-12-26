// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useCampaignRules } from '../useCampaignRules';
import { useCampaignSystemSelection } from '../useCampaignSystemSelection';
import { useRulesHistory } from '../useRulesHistory';

import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { ApiError } from '@/lib/api/client';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { campaignKeys } from '@/lib/hooks/campaigns/keys';

const api = vi.hoisted(() => ({
    rules: vi.fn(),
    list: vi.fn(),
    preview: vi.fn(),
    restore: vi.fn(),
}));

vi.mock('@/lib/api/rules', () => ({
    getCampaignRules: api.rules,
    updateCampaignRules: vi.fn(),
}));
vi.mock('@/lib/api/rules-history', () => ({
    getRulesVersions: api.list,
    getRulesVersion: api.preview,
    restoreRulesVersion: api.restore,
}));
vi.mock('next/navigation', () => ({
    useRouter: () => ({ refresh: vi.fn() }),
}));

const rulesOf = (modules: string[]) => ({
    system: { key: 'dnd5e', modules },
});

beforeEach(() => {
    vi.clearAllMocks();
    api.rules.mockResolvedValue(rulesOf([]));
    api.list.mockResolvedValue([]);
    api.preview.mockResolvedValue({ number: 1, expected: 'old' });
});

afterEach(cleanup);

/** The rules page: the form's observer and, set up after it, the header's */
async function mount() {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });

    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>
            <ConfirmProvider>{children}</ConfirmProvider>
        </QueryClientProvider>
    );

    const view = renderHook(
        () => ({
            rules: useCampaignRules('c1'),
            selection: useCampaignSystemSelection('c1'),
            history: useRulesHistory('c1', { open: true, selected: 1 }),
        }),
        { wrapper }
    );

    await waitFor(() => {
        expect(view.result.current.selection).toBeTruthy();
        expect(view.result.current.history.preview.data).toBeTruthy();
    });

    api.rules.mockResolvedValue(rulesOf(['morale']));

    return { client, result: view.result };
}

describe('useRulesHistory beside the header selection', () => {
    it('refetches the rules when they are invalidated', async () => {
        const { client, result } = await mount();

        await act(() =>
            client.invalidateQueries({ queryKey: campaignKeys.rules('c1') })
        );

        expect(
            client.getQueryState(campaignKeys.rules('c1'))?.error
        ).toBeNull();
        await waitFor(() =>
            expect(result.current.rules.data).toEqual(rulesOf(['morale']))
        );
    });

    it('refreshes the rules, the preview and the list after a stale restore', async () => {
        api.restore.mockRejectedValue(
            new ApiError(
                'changed',
                409,
                '/restore',
                undefined,
                API_ERRORS.RULES_CHANGED
            )
        );

        const { client, result } = await mount();

        api.preview.mockResolvedValue({ number: 1, expected: 'new' });

        await act(() => result.current.history.restore.run());

        await waitFor(() => {
            expect(result.current.history.restore.isStale).toBe(true);
            expect(result.current.history.preview.data?.expected).toBe('new');
            expect(result.current.rules.data).toEqual(rulesOf(['morale']));
        });
        expect(
            client.getQueryState(campaignKeys.rules('c1'))?.error
        ).toBeNull();
        expect(api.list).toHaveBeenCalledTimes(2);
    });
});
