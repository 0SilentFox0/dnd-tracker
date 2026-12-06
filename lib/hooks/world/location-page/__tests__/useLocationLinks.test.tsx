// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useLocationLinks } from '../useLocationLinks';

import * as battlesApi from '@/lib/api/battles';

const send = vi.fn(async () => true);

vi.mock('@/lib/api/battles', () => ({
    getBattleBriefs: vi.fn(async () => [
        { id: 'b1', name: 'Ambush', status: 'prepared' },
    ]),
    startBattle: vi.fn(async () => ({})),
}));
vi.mock('@/lib/api/tracks', () => ({
    getTracks: vi.fn(async () => [{ id: 't1', title: 'Tavern' }]),
}));
vi.mock('@/lib/hooks/common', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/hooks/common')>()),
    useNotify: () => vi.fn(),
}));
vi.mock('@/lib/hooks/show', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/hooks/show')>()),
    useShowControl: () => ({ send, pending: false }),
}));

function setup(enabled = true) {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });

    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    return renderHook(
        () =>
            useLocationLinks({
                campaignId: 'c1',
                battleIds: ['b1', 'gone'],
                trackIds: ['t1'],
                enabled,
            }),
        { wrapper }
    );
}

beforeEach(() => vi.clearAllMocks());

describe('useLocationLinks', () => {
    it('resolves names and marks deleted ids as missing', async () => {
        const { result } = setup();

        await waitFor(() =>
            expect(result.current.battles[0].item).not.toBeNull()
        );

        expect(result.current.battles[0].item?.name).toBe('Ambush');
        expect(result.current.battles[1]).toEqual({ id: 'gone', item: null });
        await waitFor(() =>
            expect(result.current.tracks[0].item?.title).toBe('Tavern')
        );
    });

    it('exposes the query error and retries it', async () => {
        vi.mocked(battlesApi.getBattleBriefs).mockRejectedValueOnce(
            new Error('boom')
        );

        const { result } = setup();

        await waitFor(() => expect(result.current.error).toBeTruthy());

        act(() => result.current.retry());

        await waitFor(() => expect(result.current.error).toBeNull());
        expect(result.current.battles[0].item?.name).toBe('Ambush');
    });

    it('does not fetch when disabled', () => {
        setup(false);

        expect(battlesApi.getBattleBriefs).not.toHaveBeenCalled();
    });

    it('starts a prepared battle then shows it', async () => {
        const { result } = setup();

        await waitFor(() =>
            expect(result.current.battles[0].item).not.toBeNull()
        );

        act(() => result.current.actions.launchBattle('b1'));

        await waitFor(() =>
            expect(send).toHaveBeenCalledWith({
                action: 'battle',
                battleId: 'b1',
            })
        );
        expect(battlesApi.startBattle).toHaveBeenCalledWith('c1', 'b1', {});
    });

    it('plays a track through the show audio command', () => {
        const { result } = setup();

        act(() => result.current.actions.playTrack('t1'));

        expect(send).toHaveBeenCalledWith({
            action: 'audio',
            command: { action: 'play', trackId: 't1' },
        });
    });
});
