// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/api/client';
import { updateCampaignRules } from '@/lib/api/rules';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { useCampaignModules } from '@/lib/hooks/campaigns';
import { campaignKeys } from '@/lib/hooks/campaigns/keys';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { SYSTEM_META, type SystemMeta } from '@/lib/utils/rules/systems/meta';
import type { CampaignRulesView } from '@/types/campaign/campaigns';

const refresh = vi.fn();

const confirm = vi.fn();

const notify = vi.fn();

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));
vi.mock('@/lib/api/rules', () => ({
    getCampaignRules: vi.fn(),
    updateCampaignRules: vi.fn(),
}));
vi.mock('@/lib/hooks/common', () => ({
    useConfirm: () => confirm,
    useNotify: () => notify,
}));

const view = (
    system: { key: string; modules?: string[] },
    systemLocked = false,
    hasCharacters = systemLocked
): CampaignRulesView => ({
    ...DEFAULT_RULES,
    system,
    systemLocked,
    hasCharacters,
});

const setup = (rules: CampaignRulesView) => {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });

    client.setQueryData(campaignKeys.rules('c1'), rules);
    client.setQueryData(['campaign-members', 'c1'], ['m']);

    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    return {
        client,
        ...renderHook(() => useCampaignModules('c1'), { wrapper }),
    };
};

beforeEach(() => {
    vi.clearAllMocks();
    confirm.mockResolvedValue(true);
});

describe('useCampaignModules', () => {
    it('toggles come from the server data', () => {
        const { result } = setup(view({ key: 'dnd5e', modules: ['offhand'] }));

        expect(
            result.current.toggles.find((t) => t.id === 'offhand')?.active
        ).toBe(true);
    });

    it('a free module: sends the patch, stores the view, refreshes the rest', async () => {
        const next = view({ key: 'dnd5e', modules: ['offhand'] });

        vi.mocked(updateCampaignRules).mockResolvedValue(next);

        const { client, result } = setup(view({ key: 'dnd5e' }));

        const invalidate = vi.spyOn(client, 'invalidateQueries');

        await act(() =>
            result.current.apply({ key: 'dnd5e', modules: ['offhand'] })
        );

        expect(updateCampaignRules).toHaveBeenCalledWith('c1', {
            system: { modules: ['offhand'] },
        });
        expect(confirm).not.toHaveBeenCalled();
        expect(client.getQueryData(campaignKeys.rules('c1'))).toEqual(next);
        expect(refresh).toHaveBeenCalled();

        const { predicate } = invalidate.mock.calls[0][0] as {
            predicate: (q: { queryKey: readonly unknown[] }) => boolean;
        };

        expect(predicate({ queryKey: campaignKeys.rules('c1') })).toBe(false);
        expect(predicate({ queryKey: ['campaign-members', 'c1'] })).toBe(true);
    });

    it('a setup module in a campaign with heroes asks before the request', async () => {
        vi.mocked(updateCampaignRules).mockResolvedValue(
            view({ key: 'homm', modules: [] }, true)
        );

        const { result } = setup(view({ key: 'homm' }, true));

        await act(() => result.current.apply({ key: 'homm', modules: [] }));

        expect(confirm).toHaveBeenCalledTimes(1);
        expect(vi.mocked(updateCampaignRules).mock.calls[0][1]).toMatchObject({
            confirm: true,
        });
    });

    it('a campaign with units only does not ask for a setup module', async () => {
        vi.mocked(updateCampaignRules).mockResolvedValue(
            view({ key: 'homm', modules: [] }, true, false)
        );

        const { result } = setup(view({ key: 'homm' }, true, false));

        await act(() => result.current.apply({ key: 'homm', modules: [] }));

        expect(confirm).not.toHaveBeenCalled();
        expect(updateCampaignRules).toHaveBeenCalledTimes(1);
        expect(
            vi.mocked(updateCampaignRules).mock.calls[0][1]
        ).not.toHaveProperty('confirm');
    });

    it('declining the confirmation sends nothing', async () => {
        confirm.mockResolvedValue(false);

        const { result } = setup(view({ key: 'homm' }, true));

        await act(() => result.current.apply({ key: 'homm', modules: [] }));

        expect(updateCampaignRules).not.toHaveBeenCalled();
    });

    it('a server 409 for confirmation asks and retries once with confirm', async () => {
        vi.mocked(updateCampaignRules)
            .mockRejectedValueOnce(
                new ApiError(
                    'x',
                    409,
                    '/rules',
                    undefined,
                    API_ERRORS.SYSTEM_MODULE_CONFIRM
                )
            )
            .mockResolvedValueOnce(view({ key: 'homm', modules: [] }));

        const { result } = setup(view({ key: 'homm' }, false));

        await act(() => result.current.apply({ key: 'homm', modules: [] }));
        await waitFor(() =>
            expect(updateCampaignRules).toHaveBeenCalledTimes(2)
        );

        expect(confirm).toHaveBeenCalledTimes(1);
        expect(vi.mocked(updateCampaignRules).mock.calls[1][1]).toMatchObject({
            confirm: true,
        });
    });

    it('any other error goes to notify', async () => {
        vi.mocked(updateCampaignRules).mockRejectedValue(new Error('boom'));

        const { result } = setup(view({ key: 'dnd5e' }));

        await act(() =>
            result.current.apply({ key: 'dnd5e', modules: ['offhand'] })
        );

        expect(notify).toHaveBeenCalledWith('boom');
        expect(refresh).not.toHaveBeenCalled();
    });

    it('apply sends the draft as one PATCH with the full explicit set', async () => {
        vi.mocked(updateCampaignRules).mockResolvedValue(
            view({ key: 'dnd5e', modules: ['lair', 'offhand'] })
        );

        const { result } = setup(view({ key: 'dnd5e' }));

        await act(() =>
            result.current.apply({
                key: 'dnd5e',
                modules: ['lair', 'offhand'],
            })
        );

        expect(updateCampaignRules).toHaveBeenCalledTimes(1);
        expect(updateCampaignRules).toHaveBeenCalledWith('c1', {
            system: { modules: ['lair', 'offhand'] },
        });
        expect(confirm).not.toHaveBeenCalled();
    });

    it('apply asks once for setup modules in a campaign with heroes and may switch off to []', async () => {
        vi.mocked(updateCampaignRules).mockResolvedValue(
            view({ key: 'homm', modules: [] }, true)
        );

        const { result } = setup(view({ key: 'homm' }, true));

        await act(() => result.current.apply({ key: 'homm', modules: [] }));

        expect(confirm).toHaveBeenCalledTimes(1);
        expect(updateCampaignRules).toHaveBeenCalledWith('c1', {
            system: { modules: [] },
            confirm: true,
        });
    });

    it('apply sends a switched-off builtin module as a negation', async () => {
        const metas = SYSTEM_META as unknown as SystemMeta[];

        metas.push({
            module: 'dtest',
            kind: 'addon',
            keys: [],
            requires: ['d20'],
            builtin: true,
            i18n: {},
        });

        try {
            vi.mocked(updateCampaignRules).mockResolvedValue(
                view({ key: 'dnd5e', modules: ['-dtest', 'offhand'] })
            );

            const { result } = setup(view({ key: 'dnd5e' }));

            await act(() =>
                result.current.apply({
                    key: 'dnd5e',
                    modules: ['offhand', '-dtest'],
                })
            );

            expect(updateCampaignRules).toHaveBeenCalledWith('c1', {
                system: { modules: ['-dtest', 'offhand'] },
            });
        } finally {
            metas.pop();
        }
    });
});
