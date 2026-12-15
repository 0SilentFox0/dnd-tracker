// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { deleteCampaign } from '@/lib/api/campaigns';
import {
    CARD_FADE_MS,
    useDeleteCampaignCard,
} from '@/lib/hooks/campaigns/useDeleteCampaignCard';
import type { ConfirmOptions } from '@/lib/hooks/common/confirm-context';

const refresh = vi.fn();

const confirm = vi.fn();

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));
vi.mock('next-intl', () => ({ useTranslations: () => (k: string) => k }));
vi.mock('@/lib/api/campaigns', () => ({ deleteCampaign: vi.fn() }));
vi.mock('@/lib/hooks/common', () => ({ useConfirm: () => confirm }));

describe('useDeleteCampaignCard', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.useFakeTimers();
        confirm.mockImplementation(async (o: ConfirmOptions) => {
            await o.onConfirm?.();

            return true;
        });
    });

    afterEach(() => vi.useRealTimers());

    const setup = () => {
        const client = new QueryClient();

        const wrapper = ({ children }: { children: ReactNode }) => (
            <QueryClientProvider client={client}>
                {children}
            </QueryClientProvider>
        );

        return {
            client,
            ...renderHook(
                () => useDeleteCampaignCard({ id: 'c1', name: 'Alpha' }),
                { wrapper }
            ),
        };
    };

    it('питає підтвердження з назвою кампанії', async () => {
        vi.mocked(deleteCampaign).mockResolvedValue({ success: true });

        const { result } = setup();

        await act(() => result.current.ask());
        expect(confirm).toHaveBeenCalledWith(
            expect.objectContaining({
                title: 'settings.confirmDelete.title',
                destructive: true,
            })
        );
    });

    it('після успіху ховає картку, чистить кеш і оновлює список після fade', async () => {
        vi.mocked(deleteCampaign).mockResolvedValue({ success: true });

        const { client, result } = setup();

        client.setQueryData(['campaign-members', 'c1'], []);
        client.setQueryData(['campaign-members', 'c2'], []);
        await act(() => result.current.ask());
        expect(deleteCampaign).toHaveBeenCalledWith('c1');
        expect(result.current.removed).toBe(true);
        expect(result.current.gone).toBe(false);
        expect(refresh).not.toHaveBeenCalled();
        expect(client.getQueryData(['campaign-members', 'c1'])).toBeUndefined();
        expect(client.getQueryData(['campaign-members', 'c2'])).toEqual([]);
        act(() => vi.advanceTimersByTime(CARD_FADE_MS));
        expect(refresh).toHaveBeenCalledTimes(1);
        expect(result.current.gone).toBe(true);
    });

    it('при відхиленні підтвердження нічого не видаляє', async () => {
        confirm.mockResolvedValue(false);

        const { result } = setup();

        await act(() => result.current.ask());
        expect(deleteCampaign).not.toHaveBeenCalled();
        expect(result.current.removed).toBe(false);
    });

    it('при помилці API картка лишається', async () => {
        vi.mocked(deleteCampaign).mockRejectedValue(new Error('fail'));
        confirm.mockImplementation(async (o: ConfirmOptions) => {
            await o.onConfirm?.().catch(() => undefined);

            return false;
        });

        const { result } = setup();

        await act(() => result.current.ask());
        expect(result.current.removed).toBe(false);
        expect(refresh).not.toHaveBeenCalled();
    });
});
