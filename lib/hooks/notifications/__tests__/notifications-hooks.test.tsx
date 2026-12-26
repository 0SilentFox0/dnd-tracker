// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    notificationKeys,
    useMarkRead,
    useNotificationsSync,
    useSeenOnOpen,
} from '..';

import { markNotificationsRead } from '@/lib/api/notifications';
import { characterKeys } from '@/lib/hooks/characters/keys';
import { usePusherChannel } from '@/lib/hooks/common/usePusherChannel';
import type { PlayerNotification } from '@/types/platform/notifications';

vi.mock('@/lib/api/notifications', () => ({
    getNotifications: vi.fn(),
    markNotificationsRead: vi.fn(),
}));
vi.mock('@/lib/hooks/common/usePusherChannel', () => ({
    usePusherChannel: vi.fn(),
}));

const n = (
    type: PlayerNotification['type'],
    refId: string
): PlayerNotification => ({
    id: `${type}-${refId}`,
    type,
    refId,
    href: '/h',
    createdAt: '2026-10-28T00:00:00.000Z',
});

const setup = (data?: PlayerNotification[]) => {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    });

    if (data) client.setQueryData(notificationKeys.list('c1'), data);

    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    return { client, wrapper };
};

describe('useSeenOnOpen', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(markNotificationsRead).mockResolvedValue({ count: 2 });
    });

    it('captures unread refIds of the types, marks them read once, keeps the set', async () => {
        const { wrapper } = setup([
            n('item', 'a1'),
            n('item', 'a2'),
            n('level', 'c:4'),
        ]);

        const { result } = renderHook(
            () => useSeenOnOpen('c1', { types: ['item'] }),
            { wrapper }
        );

        await waitFor(() =>
            expect(result.current).toEqual(new Set(['a1', 'a2']))
        );
        await waitFor(() =>
            expect(markNotificationsRead).toHaveBeenCalledTimes(1)
        );
        expect(markNotificationsRead).toHaveBeenCalledWith('c1', {
            types: ['item'],
        });

        await new Promise((r) => setTimeout(r, 20));

        expect(result.current).toEqual(new Set(['a1', 'a2']));
        expect(markNotificationsRead).toHaveBeenCalledTimes(1);
    });

    it('picks up notifications that arrive while the tab stays mounted', async () => {
        const { client, wrapper } = setup([n('item', 'a1')]);

        const { result } = renderHook(
            () => useSeenOnOpen('c1', { types: ['item'] }),
            { wrapper }
        );

        await waitFor(() =>
            expect(markNotificationsRead).toHaveBeenCalledTimes(1)
        );

        act(() =>
            client.setQueryData(notificationKeys.list('c1'), [n('item', 'a2')])
        );

        await waitFor(() =>
            expect(result.current).toEqual(new Set(['a1', 'a2']))
        );
        expect(markNotificationsRead).toHaveBeenCalledTimes(2);
    });

    it('does nothing when disabled', async () => {
        const { wrapper } = setup([n('item', 'a1')]);

        const { result } = renderHook(
            () => useSeenOnOpen('c1', { types: ['item'], enabled: false }),
            { wrapper }
        );

        await new Promise((r) => setTimeout(r, 20));

        expect(result.current.size).toBe(0);
        expect(markNotificationsRead).not.toHaveBeenCalled();
    });

    it('does not call the api without unread of those types', async () => {
        const { wrapper } = setup([n('level', 'c:4')]);

        renderHook(() => useSeenOnOpen('c1', { types: ['item'] }), { wrapper });
        await new Promise((r) => setTimeout(r, 20));

        expect(markNotificationsRead).not.toHaveBeenCalled();
    });
});

describe('useMarkRead', () => {
    beforeEach(() => vi.clearAllMocks());

    it('refreshes the bell after settling', async () => {
        vi.mocked(markNotificationsRead).mockResolvedValue(undefined as never);

        const { client, wrapper } = setup([]);

        const spy = vi.spyOn(client, 'invalidateQueries');

        const { result } = renderHook(() => useMarkRead('c1'), { wrapper });

        await act(() => result.current.markRead({ types: ['item'] } as never));

        expect(spy).toHaveBeenCalledWith({ queryKey: notificationKeys.all });
    });
});

describe('useNotificationsSync', () => {
    beforeEach(() => vi.clearAllMocks());

    const handlerFor = () => {
        const [, handlers] = vi
            .mocked(usePusherChannel)
            .mock.calls.at(-1) as unknown as [
            string | null,
            Record<string, (d: unknown) => void>,
        ];

        return handlers['notifications-changed'];
    };

    it('invalidates the whole notifications prefix and the sheet', () => {
        const { client, wrapper } = setup([]);

        const spy = vi.spyOn(client, 'invalidateQueries');

        renderHook(() => useNotificationsSync('u1'), { wrapper });

        expect(vi.mocked(usePusherChannel).mock.calls.at(-1)?.[0]).toBe(
            'private-notify-u1'
        );

        handlerFor()({ campaignId: 'c2' });

        expect(spy).toHaveBeenCalledWith({ queryKey: notificationKeys.all });
        expect(spy).toHaveBeenCalledWith({
            queryKey: characterKeys.sheet('c2'),
        });
    });

    it('uses a null channel without a user', () => {
        const { wrapper } = setup([]);

        renderHook(() => useNotificationsSync(null), { wrapper });

        expect(vi.mocked(usePusherChannel).mock.calls.at(-1)?.[0]).toBeNull();
    });
});
