import { type CategorizedTrack, trackLabelOf } from './playlist-groups';

import type { TrackPlaylist } from '@/types/audio';

export type TrackScope =
    | { kind: 'all' }
    | { kind: 'category'; name: string }
    | { kind: 'favorites' }
    | { kind: 'playlist'; id: string };

export type TrackSort = 'order' | 'name' | 'duration';

export type TrackViewMode = 'grid' | 'list';

export const ALL_SCOPE: TrackScope = { kind: 'all' };

interface ViewTrack extends CategorizedTrack {
    id: string;
    isFavorite: boolean;
    durationSec: number | null;
}

export function scopeTracks<T extends ViewTrack>(
    tracks: T[],
    playlists: TrackPlaylist[],
    scope: TrackScope,
    categoryOf: (t: T) => string
): T[] {
    switch (scope.kind) {
        case 'all':
            return tracks;
        case 'category':
            return tracks.filter((t) => categoryOf(t) === scope.name);
        case 'favorites':
            return tracks.filter((t) => t.isFavorite);
        case 'playlist': {
            const byId = new Map(tracks.map((t) => [t.id, t]));

            const ids = playlists.find((p) => p.id === scope.id)?.trackIds;

            return (ids ?? []).flatMap((id) => byId.get(id) ?? []);
        }
    }
}

export function sortTracks<T extends ViewTrack>(
    tracks: T[],
    sort: TrackSort
): T[] {
    if (sort === 'order') return tracks;

    const by =
        sort === 'name'
            ? (a: T, b: T) =>
                  trackLabelOf(a).localeCompare(trackLabelOf(b), undefined, {
                      sensitivity: 'base',
                      numeric: true,
                  })
            : (a: T, b: T) =>
                  (a.durationSec ?? Infinity) - (b.durationSec ?? Infinity);

    return [...tracks].sort(by);
}

export const scopeKey = (scope: TrackScope): string | null => {
    switch (scope.kind) {
        case 'all':
            return null;
        case 'category':
            return `cat:${scope.name}`;
        case 'favorites':
            return 'fav';
        case 'playlist':
            return `pl:${scope.id}`;
    }
};

export function scopeOfKey(key: string | null): TrackScope {
    if (!key) return ALL_SCOPE;

    if (key === 'fav') return { kind: 'favorites' };

    if (key.startsWith('cat:'))
        return { kind: 'category', name: key.slice(4) };

    if (key.startsWith('pl:')) return { kind: 'playlist', id: key.slice(3) };

    return ALL_SCOPE;
}
