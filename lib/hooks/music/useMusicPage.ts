'use client';

import { useCallback, useMemo } from 'react';

import { useMusicCollections } from './useMusicCollections';
import { useMusicLibrary } from './useMusicLibrary';
import { useTrackPreview } from './useTrackPreview';

// deep import: the audio barrel reaches back into `lib/hooks/music` through usePlayerAudio
import { usePlaylistView } from '@/lib/hooks/audio/usePlaylistView';
import { moveTrackInGroup } from '@/lib/utils/audio/order';
import {
    BATTLE_TRACK_GROUP,
    OTHER_TRACK_GROUP,
} from '@/lib/utils/audio/playlist-groups';
import type { TrackScope } from '@/lib/utils/audio/track-view';
import type { CampaignTrack } from '@/types/audio';

export function useMusicPage(campaignId: string, initial: CampaignTrack[]) {
    const library = useMusicLibrary(campaignId, initial);

    const collections = useMusicCollections(campaignId);

    const preview = useTrackPreview();

    const view = usePlaylistView(library.tracks, {
        playlists: collections.playlists,
    });

    const stats = useMemo(
        () => ({
            tracks: library.tracks.length,
            categories: view.categories.length,
            durationSec: library.tracks.reduce(
                (sum, t) => sum + (t.durationSec ?? 0),
                0
            ),
            favorites: view.favoritesCount,
        }),
        [library.tracks, view.categories.length, view.favoritesCount]
    );

    const scope = view.scope.value;

    const sortedByOrder = view.sort.value === 'order';

    const canMove = useCallback(
        (track: CampaignTrack, dir: -1 | 1) => {
            if (library.isBusy || !sortedByOrder || view.filter.active)
                return false;

            if (scope.kind === 'playlist') {
                const at = view.visible.findIndex((t) => t.id === track.id);

                return dir === -1 ? at > 0 : at < view.visible.length - 1;
            }

            return !!moveTrackInGroup(library.tracks, track.id, dir);
        },
        [library, sortedByOrder, view, scope]
    );

    const move = useCallback(
        (track: CampaignTrack, dir: -1 | 1) => {
            if (scope.kind === 'playlist')
                collections.actions.moveTrack(scope.id, track.id, dir);
            else library.move(track.id, dir);
        },
        [scope, collections.actions, library]
    );

    const dropTrack = useCallback(
        (target: TrackScope, trackId: string) => {
            if (!trackId) return;

            if (target.kind === 'playlist')
                collections.actions.addTrack(target.id, trackId);
            else if (
                target.kind === 'category' &&
                target.name !== BATTLE_TRACK_GROUP
            )
                void library.update(trackId, {
                    category: target.name === OTHER_TRACK_GROUP ? null : target.name,
                });
        },
        [collections.actions, library]
    );

    return { library, collections, preview, view, stats, canMove, move, dropTrack };
}
