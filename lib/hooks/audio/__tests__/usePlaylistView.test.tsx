// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { usePlaylistView } from '../usePlaylistView';

import type { CampaignTrack, TrackPlaylist } from '@/types/media/audio';

const track = (id: string, title: string, over: Partial<CampaignTrack> = {}): CampaignTrack => ({
    id,
    title,
    kind: 'youtube',
    url: null,
    youtubeId: 'dQw4w9WgXcQ',
    durationSec: null,
    sortOrder: 0,
    createdAt: '',
    category: null,
    isFavorite: false,
    ...over,
});

const tracks = [
    track('a', 'Zeta', { category: 'Fight', durationSec: 10 }),
    track('b', 'Alpha', { category: 'Fight', durationSec: 50, isFavorite: true }),
    track('c', 'Calm', { category: 'Rest' }),
];

const playlists: TrackPlaylist[] = [{ id: 'p', name: 'P', sortOrder: 0, trackIds: ['c', 'b'] }];

const ids = (list: CampaignTrack[]) => list.map((t) => t.id);

describe('usePlaylistView scope and sort', () => {
    it('counts categories and favorites', () => {
        const { result } = renderHook(() => usePlaylistView(tracks, { playlists }));

        expect(result.current.categories).toEqual([
            { name: 'Fight', count: 2 },
            { name: 'Rest', count: 1 },
        ]);
        expect(result.current.favoritesCount).toBe(1);
        expect(ids(result.current.visible)).toEqual(['a', 'b', 'c']);
    });

    it('scopes to a category, favorites and a playlist in its manual order', () => {
        const { result } = renderHook(() => usePlaylistView(tracks, { playlists }));

        act(() => result.current.scope.set({ kind: 'category', name: 'Fight' }));
        expect(ids(result.current.visible)).toEqual(['a', 'b']);

        act(() => result.current.scope.set({ kind: 'favorites' }));
        expect(ids(result.current.visible)).toEqual(['b']);

        act(() => result.current.scope.set({ kind: 'playlist', id: 'p' }));
        expect(ids(result.current.visible)).toEqual(['c', 'b']);
    });

    it('sorts by name and duration', () => {
        const { result } = renderHook(() => usePlaylistView(tracks, { playlists }));

        act(() => result.current.sort.set('name'));
        expect(ids(result.current.visible)).toEqual(['b', 'c', 'a']);

        act(() => result.current.sort.set('duration'));
        expect(ids(result.current.visible)).toEqual(['a', 'b', 'c']);
    });

    it('falls back to all when the scoped playlist disappears', () => {
        const { result, rerender } = renderHook(
            ({ pl }) => usePlaylistView(tracks, { playlists: pl }),
            { initialProps: { pl: playlists } }
        );

        act(() => result.current.scope.set({ kind: 'playlist', id: 'p' }));
        rerender({ pl: [] });
        expect(result.current.scope.value).toEqual({ kind: 'all' });
    });
});
