// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { trackPlaylistKeys } from '../keys';
import { useTrackPlaylists } from '../useTrackPlaylists';

import { setTrackPlaylistItems } from '@/lib/api/track-playlists';

vi.mock('@/lib/api/track-playlists', () => ({
    getTrackPlaylists: vi.fn(async () => [
        { id: 'p1', name: 'P', sortOrder: 0, trackIds: [] },
    ]),
    createTrackPlaylist: vi.fn(),
    renameTrackPlaylist: vi.fn(),
    deleteTrackPlaylist: vi.fn(),
    setTrackPlaylistItems: vi.fn(),
}));

describe('useTrackPlaylists.setItems', () => {
    it('builds each list from the latest cache so quick adds do not clobber each other', async () => {
        let land = () => {};

        vi.mocked(setTrackPlaylistItems).mockImplementationOnce(
            () =>
                new Promise((resolve) => {
                    land = () => resolve({} as never);
                })
        );
        vi.mocked(setTrackPlaylistItems).mockImplementation(
            () => new Promise(() => {})
        );

        const client = new QueryClient();

        const wrapper = ({ children }: { children: ReactNode }) => (
            <QueryClientProvider client={client}>{children}</QueryClientProvider>
        );

        const { result } = renderHook(() => useTrackPlaylists('c1'), {
            wrapper,
        });

        await waitFor(() => expect(result.current.playlists).toHaveLength(1));

        act(() => {
            void result.current.actions.setItems('p1', (ids) => [...ids, 'a']);
            void result.current.actions.setItems('p1', (ids) => [...ids, 'b']);
        });

        // the second list waits for the first, so the server sees them in order
        await waitFor(() => expect(setTrackPlaylistItems).toHaveBeenCalled());
        expect(setTrackPlaylistItems).toHaveBeenCalledTimes(1);

        await act(async () => land());

        await waitFor(() =>
            expect(setTrackPlaylistItems).toHaveBeenLastCalledWith('c1', 'p1', [
                'a',
                'b',
            ])
        );
        expect(
            client.getQueryData<{ trackIds: string[] }[]>(
                trackPlaylistKeys.list('c1')
            )?.[0].trackIds
        ).toEqual(['a', 'b']);
    });
});
