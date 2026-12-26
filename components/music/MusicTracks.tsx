'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { Heart } from 'lucide-react';

import type { TrackItemProps } from './track/track-item';
import { TrackCard } from './track/TrackCard';
import { TrackCollection } from './track/TrackCollection';
import { SECTION_TRACK_LIMIT, TrackSection } from './track/TrackSection';
import { TrackSectionHeader } from './track/TrackSectionHeader';
import { PlaylistBar } from './PlaylistBar';
import { TrackCategoryIcon } from './TrackCategoryIcon';

import { SearchEmptyState } from '@/components/common/states/SearchEmptyState';
import type { useMusicPage } from '@/lib/hooks/music';
import { trackGroupLabel } from '@/lib/utils/audio/playlist-groups';
import { trackLink } from '@/lib/utils/audio/track-link';
import type { TrackScope } from '@/lib/utils/audio/track-view';
import type { CampaignTrack, TrackPlaylist } from '@/types/media/audio';

type MusicPage = ReturnType<typeof useMusicPage>;

function ScopeHeader({ scope, count }: { scope: TrackScope; count: number }) {
    const t = useTranslations('music');

    const tr = useTranslations();

    if (scope.kind === 'category')
        return (
            <TrackSectionHeader
                icon={<TrackCategoryIcon name={scope.name} className="size-6" />}
                title={trackGroupLabel(tr, scope.name)}
                count={count}
            />
        );

    if (scope.kind === 'favorites')
        return (
            <TrackSectionHeader
                icon={<Heart className="size-6" />}
                title={t('rail.favorites')}
                count={count}
            />
        );

    return null;
}

function NoTracks({ view }: { view: MusicPage['view'] }) {
    const t = useTranslations('music.page');

    if (view.filter.active)
        return (
            <SearchEmptyState
                query={view.filter.data.query}
                onClear={view.filter.reset}
            />
        );

    return (
        <p className="text-sm text-hud-muted">
            {view.scope.value.kind === 'playlist'
                ? t('emptyPlaylist')
                : t('emptyFavorites')}
        </p>
    );
}

/** Sections by category for the whole library, one list for a chosen scope or a filter. */
function TrackList({
    page: { library, collections, preview, view, canMove, move },
    playlist,
    onEdit,
}: {
    page: MusicPage;
    playlist?: TrackPlaylist;
    onEdit(track: CampaignTrack): void;
}) {
    const tr = useTranslations();

    const { groups, visible } = view;

    const scope = view.scope.value;

    const showSections = scope.kind === 'all' && !view.filter.active;

    const displayed = useMemo(
        () =>
            showSections
                ? groups.flatMap((g) => g.tracks.slice(0, SECTION_TRACK_LIMIT))
                : visible,
        [showSections, groups, visible]
    );

    const indexOf = useMemo(
        () => new Map(displayed.map((track, i) => [track.id, i])),
        [displayed]
    );

    const sourceTourId = displayed.find((track) => trackLink(track))?.id;

    const renderTrack = (track: CampaignTrack) => {
        const playing = preview.playingId === track.id;

        const props: TrackItemProps = {
            track,
            playlists: collections.playlists,
            state: {
                playing,
                failed: preview.failedId === track.id,
                progress: playing ? preview.progress : null,
                canEarlier: canMove(track, -1),
                canLater: canMove(track, 1),
                index: indexOf.get(track.id) ?? 0,
                tourSource: track.id === sourceTourId,
            },
            actions: {
                onToggle: () => preview.toggle(track),
                onRename: (title) => library.rename(track.id, title),
                onEdit: () => onEdit(track),
                onDelete: () => void library.remove(track),
                onFavorite: (value) =>
                    collections.toggleFavorite(track.id, value),
                onMove: (dir) => move(track, dir),
                onAddToPlaylist: (id) =>
                    collections.actions.addTrack(id, track.id),
                onDuration: (sec) => library.saveDuration(track.id, sec),
                ...(playlist && {
                    onRemoveFromPlaylist: () =>
                        collections.actions.removeTrack(playlist.id, track.id),
                }),
            },
        };

        return <TrackCard key={track.id} {...props} />;
    };

    if (showSections)
        return groups.map((g) => (
            <TrackSection
                key={g.name}
                name={g.name}
                label={trackGroupLabel(tr, g.name)}
                tracks={g.tracks}
                onShowAll={() =>
                    view.scope.set({ kind: 'category', name: g.name })
                }
                renderTrack={renderTrack}
            />
        ));

    return (
        <>
            <ScopeHeader scope={scope} count={visible.length} />
            <TrackCollection>{visible.map(renderTrack)}</TrackCollection>
        </>
    );
}

export function MusicTracks({
    page,
    onEdit,
    onRenamePlaylist,
}: {
    page: MusicPage;
    onEdit(track: CampaignTrack): void;
    onRenamePlaylist(playlist: TrackPlaylist): void;
}) {
    const { collections, view } = page;

    const scope = view.scope.value;

    const playlist =
        scope.kind === 'playlist'
            ? collections.playlists.find((p) => p.id === scope.id)
            : undefined;

    return (
        <div data-tour="music.library" className="space-y-6">
            {playlist && (
                <PlaylistBar
                    name={playlist.name}
                    count={view.visible.length}
                    actions={{
                        onRename: () => onRenamePlaylist(playlist),
                        onDelete: () =>
                            void collections.actions.remove(playlist),
                    }}
                />
            )}
            {view.visible.length === 0 ? (
                <NoTracks view={view} />
            ) : (
                <TrackList page={page} playlist={playlist} onEdit={onEdit} />
            )}
        </div>
    );
}
