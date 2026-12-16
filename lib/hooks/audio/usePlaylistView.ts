'use client';

import { useMemo, useState } from 'react';

import { createStorageValue, useStorageValue } from '@/lib/hooks/common';
import {
    filterTracks,
    groupTracks,
    listTrackGroups,
    type PlaylistFilter,
    trackCategoryOf,
    type TrackGroup,
} from '@/lib/utils/audio/playlist-groups';
import {
    ALL_SCOPE,
    scopeTracks,
    sortTracks,
    type TrackScope,
    type TrackSort,
    type TrackViewMode,
} from '@/lib/utils/audio/track-view';
import type { CampaignTrack, TrackPlaylist } from '@/types/audio';

export interface PlaylistView {
    filter: {
        data: PlaylistFilter;
        set(patch: Partial<PlaylistFilter>): void;
        active: boolean;
        reset(): void;
    };
    scope: { value: TrackScope; set(scope: TrackScope): void };
    sort: { value: TrackSort; set(sort: TrackSort): void };
    view: { value: TrackViewMode; set(mode: TrackViewMode): void };
    visible: CampaignTrack[];
    categories: { name: string; count: number }[];
    favoritesCount: number;
    groupNames: string[];
    groups: TrackGroup<CampaignTrack>[];
    shownCount: number;
    collapsed: {
        has(name: string): boolean;
        toggle(name: string): void;
        all: boolean;
        toggleAll(): void;
    };
}

const NO_FILTER: PlaylistFilter = { query: '', group: null, kind: null };

const NO_PLAYLISTS: TrackPlaylist[] = [];

const viewStore = createStorageValue<TrackViewMode>('music-view-mode', 'grid', {
    parse: (raw) => (raw === 'list' ? 'list' : 'grid'),
    serialize: (mode) => mode,
});

export function usePlaylistView(
    tracks: CampaignTrack[],
    options: { playlists?: TrackPlaylist[] } = {}
): PlaylistView {
    const playlists = options.playlists ?? NO_PLAYLISTS;

    const [filter, setFilter] = useState<PlaylistFilter>(NO_FILTER);

    const [pickedScope, setScope] = useState<TrackScope>(ALL_SCOPE);

    const [sort, setSort] = useState<TrackSort>('order');

    const view = useStorageValue(viewStore, 'grid');

    const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(
        () => new Set()
    );

    const groupNames = useMemo(() => listTrackGroups(tracks), [tracks]);

    // the group may vanish after a rename: then its filter has no effect
    const effective = useMemo(
        () =>
            filter.group && !groupNames.includes(filter.group)
                ? { ...filter, group: null }
                : filter,
        [filter, groupNames]
    );

    // a vanished category or playlist falls back to "all"
    const scope = useMemo(
        () =>
            (pickedScope.kind === 'category' &&
                !groupNames.includes(pickedScope.name)) ||
            (pickedScope.kind === 'playlist' &&
                !playlists.some((p) => p.id === pickedScope.id))
                ? ALL_SCOPE
                : pickedScope,
        [pickedScope, groupNames, playlists]
    );

    const categories = useMemo(
        () =>
            groupNames.map((name) => ({
                name,
                count: tracks.filter((t) => trackCategoryOf(t) === name).length,
            })),
        [groupNames, tracks]
    );

    const shown = useMemo(
        () =>
            sortTracks(
                scopeTracks(
                    filterTracks(tracks, effective),
                    playlists,
                    scope,
                    trackCategoryOf
                ),
                sort
            ),
        [tracks, effective, playlists, scope, sort]
    );

    const groups = useMemo(() => groupTracks(shown), [shown]);

    const active = !!(
        effective.query.trim() ||
        effective.group ||
        effective.kind
    );

    const searching = !!effective.query.trim();

    const allCollapsed =
        !searching &&
        groups.length > 0 &&
        groups.every((g) => collapsed.has(g.name));

    return {
        scope: { value: scope, set: setScope },
        sort: { value: sort, set: setSort },
        view: { value: view, set: viewStore.set },
        visible: shown,
        categories,
        favoritesCount: tracks.filter((t) => t.isFavorite).length,
        filter: {
            data: effective,
            set: (patch) => setFilter((f) => ({ ...f, ...patch })),
            active,
            reset: () => setFilter(NO_FILTER),
        },
        groupNames,
        groups,
        shownCount: shown.length,
        collapsed: {
            // while searching everything is expanded so matches are not hidden in collapsed groups
            has: (name) => !searching && collapsed.has(name),
            toggle: (name) =>
                setCollapsed((s) => {
                    const next = new Set(s);

                    if (!next.delete(name)) next.add(name);

                    return next;
                }),
            all: allCollapsed,
            toggleAll: () =>
                setCollapsed(allCollapsed ? new Set() : new Set(groupNames)),
        },
    };
}
