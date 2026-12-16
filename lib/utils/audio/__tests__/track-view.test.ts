import { describe, expect, it } from 'vitest';

import {
    scopeKey,
    scopeOfKey,
    scopeTracks,
    sortTracks,
} from '../track-view';

import { trackCategoryOf } from '@/lib/utils/audio/playlist-groups';

const tr = (
    id: string,
    title: string,
    over: { durationSec?: number | null; isFavorite?: boolean; category?: string | null } = {}
) => ({
    id,
    title,
    category: over.category ?? null,
    durationSec: over.durationSec ?? null,
    isFavorite: over.isFavorite ?? false,
});

const tracks = [
    tr('a', 'Zeta', { durationSec: 30, category: 'Fight' }),
    tr('b', 'alpha', { durationSec: 90, isFavorite: true, category: 'Fight' }),
    tr('c', 'Mid', { isFavorite: true }),
];

const playlists = [{ id: 'p', name: 'P', sortOrder: 0, trackIds: ['c', 'a', 'gone'] }];

describe('scopeTracks', () => {
    it('filters by category, favorites and playlist (in playlist order, skipping missing)', () => {
        const of = (scope: Parameters<typeof scopeTracks>[2]) =>
            scopeTracks(tracks, playlists, scope, trackCategoryOf).map((t) => t.id);

        expect(of({ kind: 'all' })).toEqual(['a', 'b', 'c']);
        expect(of({ kind: 'category', name: 'Fight' })).toEqual(['a', 'b']);
        expect(of({ kind: 'favorites' })).toEqual(['b', 'c']);
        expect(of({ kind: 'playlist', id: 'p' })).toEqual(['c', 'a']);
    });
});

describe('sortTracks', () => {
    it('keeps the order, sorts by name and by duration with unknown last', () => {
        expect(sortTracks(tracks, 'order').map((t) => t.id)).toEqual(['a', 'b', 'c']);
        expect(sortTracks(tracks, 'name').map((t) => t.id)).toEqual(['b', 'c', 'a']);
        expect(sortTracks(tracks, 'duration').map((t) => t.id)).toEqual(['a', 'b', 'c']);
    });
});

describe('scope keys', () => {
    it('round-trips', () => {
        for (const scope of [
            { kind: 'all' },
            { kind: 'favorites' },
            { kind: 'category', name: 'Fight' },
            { kind: 'playlist', id: 'p' },
        ] as const)
            expect(scopeOfKey(scopeKey(scope))).toEqual(scope);
    });
});
