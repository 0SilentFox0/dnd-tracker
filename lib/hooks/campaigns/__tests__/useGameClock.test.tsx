// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { campaignKeys, useAdvanceClock } from '..';

import { advanceGameClock } from '@/lib/api/campaigns';
import { characterKeys } from '@/lib/hooks/characters/keys';
import { useNotificationsSync } from '@/lib/hooks/notifications';
import { notificationKeys } from '@/lib/hooks/notifications/keys';
import { GAME_CLOCK_EVENT } from '@/lib/pusher/channels';

vi.mock('@/lib/api/campaigns', () => ({
    advanceGameClock: vi.fn(),
    getGameClock: vi.fn(),
}));

const handlers = vi.hoisted(() => ({
    current: {} as Record<string, (d: unknown) => void>,
}));

vi.mock('@/lib/hooks/common/usePusherChannel', () => ({
    usePusherChannel: (_c: string, h: Record<string, (d: unknown) => void>) => {
        handlers.current = h;
    },
}));

const setup = () => {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    });

    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    return { client, wrapper };
};

describe('game clock hooks', () => {
    beforeEach(() => vi.clearAllMocks());

    it('useAdvanceClock writes the response into the cache', async () => {
        vi.mocked(advanceGameClock).mockResolvedValue({ gameMinutes: 70 });

        const { client, wrapper } = setup();

        const { result } = renderHook(() => useAdvanceClock('c1'), { wrapper });

        await result.current.mutateOk(10);

        await waitFor(() =>
            expect(client.getQueryData(campaignKeys.clock('c1'))).toEqual({
                gameMinutes: 70,
            })
        );
        expect(advanceGameClock).toHaveBeenCalledWith('c1', 10);
    });

    it('the pusher event updates the clock without refetching', () => {
        const { client, wrapper } = setup();

        const spy = vi.spyOn(client, 'invalidateQueries');

        renderHook(() => useNotificationsSync('u1'), { wrapper });

        handlers.current[GAME_CLOCK_EVENT]({
            campaignId: 'c1',
            gameMinutes: 600,
        });

        expect(client.getQueryData(campaignKeys.clock('c1'))).toEqual({
            gameMinutes: 600,
        });
        expect(spy).not.toHaveBeenCalled();
    });

    it('invalidates only a cached sheet that holds an expired effect', () => {
        const { client, wrapper } = setup();

        client.setQueryData(characterKeys.sheet('c1', 'a'), {
            sheetEffects: [{ expiresAt: 100 }],
        });
        client.setQueryData(characterKeys.sheet('c1', 'b'), {
            sheetEffects: [{ expiresAt: 900 }],
        });

        const spy = vi.spyOn(client, 'invalidateQueries');

        renderHook(() => useNotificationsSync('u1'), { wrapper });

        handlers.current[GAME_CLOCK_EVENT]({
            campaignId: 'c1',
            gameMinutes: 500,
        });

        expect(spy).toHaveBeenCalledTimes(1);
        expect(spy).toHaveBeenCalledWith({
            queryKey: characterKeys.sheet('c1', 'a'),
            exact: true,
        });
        expect(spy).not.toHaveBeenCalledWith(
            expect.objectContaining({ queryKey: notificationKeys.all })
        );
    });
});
