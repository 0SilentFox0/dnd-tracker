'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Clock, Heart, Layers, LayoutGrid, List, Music } from 'lucide-react';

import { CatalogArt } from '@/components/common/catalog/CatalogArt';
import { CatalogShell } from '@/components/common/catalog/CatalogShell';
import { SearchInput } from '@/components/common/fields/SearchInput';
import { EmptyState, LoadingState } from '@/components/common/states';
import { SearchEmptyState } from '@/components/common/states/SearchEmptyState';
import { ContentCopyButton } from '@/components/content-copy/ContentCopyButton';
import { HudIconButton } from '@/components/hud';
import { AddTrackMenu } from '@/components/music/AddTrackMenu';
import { AddYoutubeTrackDialog } from '@/components/music/AddYoutubeTrackDialog';
import { EditTrackDialog } from '@/components/music/EditTrackDialog';
import { MusicRail } from '@/components/music/MusicRail';
import { PlaylistBar } from '@/components/music/PlaylistBar';
import {
    PlaylistNameDialog,
    type PlaylistNameTarget,
} from '@/components/music/PlaylistNameDialog';
import type { TrackItemProps } from '@/components/music/track/track-item';
import { TrackCard } from '@/components/music/track/TrackCard';
import { TrackCollection } from '@/components/music/track/TrackCollection';
import { TrackRow } from '@/components/music/track/TrackRow';
import {
    SECTION_TRACK_LIMIT,
    TrackSection,
} from '@/components/music/track/TrackSection';
import { SelectField } from '@/components/ui/select-field';
import {
    MAX_TRACK_MB,
    TRACK_FORMATS_LABEL,
} from '@/lib/constants/music';
import { useMusicPage } from '@/lib/hooks/music';
import {
    listGroupPrefixes,
    trackGroupLabel,
} from '@/lib/utils/audio/playlist-groups';
import { trackLink } from '@/lib/utils/audio/track-link';
import type { TrackSort } from '@/lib/utils/audio/track-view';
import type { CampaignTrack } from '@/types/audio';

const SORTS: TrackSort[] = ['order', 'name', 'duration'];

export function DMMusicPageClient({
    campaignId,
    initialTracks,
    maxTracks,
}: {
    campaignId: string;
    initialTracks: CampaignTrack[];
    maxTracks: number;
}) {
    const t = useTranslations('music');

    const tr = useTranslations();

    const { library, collections, preview, view, stats, canMove, move, dropTrack } =
        useMusicPage(campaignId, initialTracks);

    const [youtubeOpen, setYoutubeOpen] = useState(false);

    const [editing, setEditing] = useState<CampaignTrack | null>(null);

    const [playlistDialog, setPlaylistDialog] =
        useState<PlaylistNameTarget | null>(null);

    const full = library.tracks.length >= maxTracks;

    const scope = view.scope.value;

    const hasTracks = library.tracks.length > 0;

    const sections = view.groups;

    const showSections = scope.kind === 'all' && !view.filter.active;

    const displayed = useMemo(
        () =>
            showSections
                ? sections.flatMap((g) => g.tracks.slice(0, SECTION_TRACK_LIMIT))
                : view.visible,
        [showSections, sections, view.visible]
    );

    const indexOf = useMemo(
        () => new Map(displayed.map((track, i) => [track.id, i])),
        [displayed]
    );

    const sourceTourId = displayed.find((track) => trackLink(track))?.id;

    const activePlaylist =
        scope.kind === 'playlist'
            ? collections.playlists.find((p) => p.id === scope.id)
            : undefined;

    const Item = view.view.value === 'grid' ? TrackCard : TrackRow;

    const renderTrack = (track: CampaignTrack) => {
        const props: TrackItemProps = {
            track,
            playlists: collections.playlists,
            state: {
                playing: preview.playingId === track.id,
                failed: preview.failedId === track.id,
                progress: preview.playingId === track.id ? preview.progress : null,
                canEarlier: canMove(track, -1),
                canLater: canMove(track, 1),
                index: indexOf.get(track.id) ?? 0,
                tourSource: track.id === sourceTourId,
            },
            actions: {
                onToggle: () => preview.toggle(track),
                onRename: (title) => library.rename(track.id, title),
                onEdit: () => setEditing(track),
                onDelete: () => void library.remove(track),
                onFavorite: (value) =>
                    collections.toggleFavorite(track.id, value),
                onMove: (dir) => move(track, dir),
                onAddToPlaylist: (id) =>
                    collections.actions.addTrack(id, track.id),
                onDuration: (sec) => library.saveDuration(track.id, sec),
                ...(activePlaylist && {
                    onRemoveFromPlaylist: () =>
                        collections.actions.removeTrack(
                            activePlaylist.id,
                            track.id
                        ),
                }),
            },
        };

        return <Item key={track.id} {...props} />;
    };

    const durationLabel = t('page.durationValue', {
        hours: Math.floor(stats.durationSec / 3600),
        minutes: Math.floor((stats.durationSec % 3600) / 60),
    });

    const body = () => {
        if (view.visible.length === 0)
            return view.filter.active ? (
                <SearchEmptyState
                    query={view.filter.data.query}
                    onClear={view.filter.reset}
                />
            ) : (
                <p className="text-sm text-hud-muted">
                    {scope.kind === 'playlist'
                        ? t('page.emptyPlaylist')
                        : t('page.emptyFavorites')}
                </p>
            );

        if (showSections)
            return sections.map((g) => (
                <TrackSection
                    key={g.name}
                    name={g.name}
                    label={trackGroupLabel(tr, g.name)}
                    tracks={g.tracks}
                    view={view.view.value}
                    onShowAll={() =>
                        view.scope.set({ kind: 'category', name: g.name })
                    }
                    renderTrack={renderTrack}
                />
            ));

        return (
            <TrackCollection view={view.view.value}>
                {view.visible.map(renderTrack)}
            </TrackCollection>
        );
    };

    return (
        <CatalogShell
            width="wide"
            header={{
                title: t('page.title'),
                subtitle: t('page.countOf', {
                    shown: view.visible.length,
                    total: library.tracks.length,
                }),
                actions: (
                    <>
                        <ContentCopyButton
                            campaignId={campaignId}
                            kind="tracks"
                        />
                        <AddTrackMenu
                            onFile={(file) => void library.upload(file)}
                            onYoutube={() => setYoutubeOpen(true)}
                            disabled={full}
                            pending={library.isBusy}
                        />
                    </>
                ),
            }}
            banner={
                hasTracks
                    ? {
                          art: <CatalogArt name="music" />,
                          stats: [
                              {
                                  key: 'tracks',
                                  icon: <Music className="size-5" />,
                                  value: stats.tracks,
                                  label: t('page.stats.tracks'),
                              },
                              {
                                  key: 'categories',
                                  icon: <Layers className="size-5" />,
                                  value: stats.categories,
                                  label: t('page.stats.categories'),
                              },
                              {
                                  key: 'duration',
                                  icon: <Clock className="size-5" />,
                                  value: durationLabel,
                                  label: t('page.stats.duration'),
                              },
                              {
                                  key: 'favorites',
                                  icon: <Heart className="size-5" />,
                                  value: stats.favorites,
                                  label: t('page.stats.favorites'),
                              },
                          ],
                      }
                    : undefined
            }
            toolbar={
                hasTracks ? (
                    <div className="flex flex-wrap items-center gap-2">
                        <SearchInput
                            value={view.filter.data.query}
                            onChange={(query) => view.filter.set({ query })}
                            label={t('search.label')}
                            placeholder={t('search.placeholder')}
                            className="min-w-48 flex-1"
                        />
                        <SelectField
                            aria-label={t('page.sortLabel')}
                            value={view.sort.value}
                            onValueChange={(v) => view.sort.set(v as TrackSort)}
                            options={SORTS.map((value) => ({
                                value,
                                label: t(`sort.${value}`),
                            }))}
                            className="w-48"
                        />
                        <div role="group" aria-label={t('view.label')} className="flex">
                            <HudIconButton
                                size="md"
                                tone={view.view.value === 'grid' ? 'gold' : 'muted'}
                                aria-pressed={view.view.value === 'grid'}
                                aria-label={t('view.grid')}
                                onClick={() => view.view.set('grid')}
                            >
                                <LayoutGrid className="size-4" />
                            </HudIconButton>
                            <HudIconButton
                                size="md"
                                tone={view.view.value === 'list' ? 'gold' : 'muted'}
                                aria-pressed={view.view.value === 'list'}
                                aria-label={t('view.list')}
                                onClick={() => view.view.set('list')}
                            >
                                <List className="size-4" />
                            </HudIconButton>
                        </div>
                    </div>
                ) : undefined
            }
            hint={
                <p className="text-sm text-hud-muted">
                    {t('page.subtitle', {
                        count: library.tracks.length,
                        max: maxTracks,
                        formats: TRACK_FORMATS_LABEL,
                        mb: MAX_TRACK_MB,
                    })}
                </p>
            }
            rail={
                hasTracks
                    ? {
                          label: t('page.railLabel'),
                          node: (
                              <MusicRail
                                  model={{
                                      total: library.tracks.length,
                                      categories: view.categories,
                                      favoritesCount: view.favoritesCount,
                                      playlists: collections.playlists,
                                  }}
                                  selected={scope}
                                  actions={{
                                      onSelect: view.scope.set,
                                      onCreatePlaylist: () =>
                                          setPlaylistDialog({ id: null, name: '' }),
                                      onDropTrack: dropTrack,
                                  }}
                              />
                          ),
                      }
                    : undefined
            }
        >
            {library.isLoading && !hasTracks ? (
                <LoadingState count={4} label={t('page.loading')} />
            ) : !hasTracks ? (
                <EmptyState
                    icon={Music}
                    title={t('page.emptyTitle')}
                    description={t('page.emptyDescription', {
                        formats: TRACK_FORMATS_LABEL,
                    })}
                />
            ) : (
                <div data-tour="music.library" className="space-y-6">
                    {activePlaylist && (
                        <PlaylistBar
                            name={activePlaylist.name}
                            actions={{
                                onRename: () =>
                                    setPlaylistDialog({
                                        id: activePlaylist.id,
                                        name: activePlaylist.name,
                                    }),
                                onDelete: () =>
                                    void collections.actions.remove(activePlaylist),
                            }}
                        />
                    )}
                    {body()}
                </div>
            )}
            <EditTrackDialog
                track={editing}
                onClose={() => setEditing(null)}
                onSave={library.update}
                pending={library.isBusy}
                groups={listGroupPrefixes(library.tracks)}
            />
            <AddYoutubeTrackDialog
                open={youtubeOpen}
                onOpenChange={setYoutubeOpen}
                onSubmit={library.addYoutube}
                pending={library.isBusy}
            />
            <PlaylistNameDialog
                target={playlistDialog}
                onClose={() => setPlaylistDialog(null)}
                onSubmit={(target, name) =>
                    target.id
                        ? collections.actions.rename(target.id, name)
                        : collections.actions.create(name)
                }
            />
        </CatalogShell>
    );
}
