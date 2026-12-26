'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Music } from 'lucide-react';

import { CatalogShell } from '@/components/common/catalog/CatalogShell';
import { EmptyState, LoadingState } from '@/components/common/states';
import { ContentCopyButton } from '@/components/content-copy/ContentCopyButton';
import { AddTrackMenu } from '@/components/music/AddTrackMenu';
import { MusicDialogs } from '@/components/music/MusicDialogs';
import { MusicRail } from '@/components/music/MusicRail';
import { MusicToolbar } from '@/components/music/MusicToolbar';
import { MusicTracks } from '@/components/music/MusicTracks';
import type { PlaylistNameTarget } from '@/components/music/PlaylistNameDialog';
import { useMusicBanner } from '@/components/music/useMusicBanner';
import { MAX_TRACK_MB, TRACK_FORMATS_LABEL } from '@/lib/constants/media/music';
import { useMusicPage } from '@/lib/hooks/music';
import type { CampaignTrack } from '@/types/media/audio';

export function DMMusicPageClient({
    campaignId,
    initialTracks,
    maxTracks,
}: {
    campaignId: string;
    initialTracks: CampaignTrack[];
    maxTracks: number;
}) {
    const t = useTranslations('music.page');

    const page = useMusicPage(campaignId, initialTracks);

    const { library, collections, view, dropTrack } = page;

    const banner = useMusicBanner(page.stats);

    const [youtubeOpen, setYoutubeOpen] = useState(false);

    const [editing, setEditing] = useState<CampaignTrack | null>(null);

    const [naming, setNaming] = useState<PlaylistNameTarget | null>(null);

    const total = library.tracks.length;

    const hasTracks = total > 0;

    const rail = {
        label: t('railLabel'),
        node: (
            <MusicRail
                model={{
                    total,
                    categories: view.categories,
                    favoritesCount: view.favoritesCount,
                    playlists: collections.playlists,
                }}
                selected={view.scope.value}
                actions={{
                    onSelect: view.scope.set,
                    onCreatePlaylist: () => setNaming({ id: null, name: '' }),
                    onDropTrack: dropTrack,
                }}
            />
        ),
    };

    return (
        <CatalogShell
            width="wide"
            header={{
                title: t('title'),
                subtitle: t('countOf', { shown: view.visible.length, total }),
                actions: (
                    <>
                        <ContentCopyButton
                            campaignId={campaignId}
                            kind="tracks"
                        />
                        <AddTrackMenu
                            onFile={(file) => void library.upload(file)}
                            onYoutube={() => setYoutubeOpen(true)}
                            disabled={total >= maxTracks}
                            pending={library.isBusy}
                        />
                    </>
                ),
            }}
            banner={hasTracks ? banner : undefined}
            toolbar={hasTracks ? <MusicToolbar view={view} /> : undefined}
            hint={
                <p className="text-sm text-hud-muted">
                    {t('subtitle', {
                        count: total,
                        max: maxTracks,
                        formats: TRACK_FORMATS_LABEL,
                        mb: MAX_TRACK_MB,
                    })}
                </p>
            }
            rail={hasTracks ? rail : undefined}
        >
            {library.isLoading && !hasTracks ? (
                <LoadingState count={4} label={t('loading')} />
            ) : !hasTracks ? (
                <EmptyState
                    icon={Music}
                    title={t('emptyTitle')}
                    description={t('emptyDescription', {
                        formats: TRACK_FORMATS_LABEL,
                    })}
                />
            ) : (
                <MusicTracks
                    page={page}
                    onEdit={setEditing}
                    onRenamePlaylist={({ id, name }) => setNaming({ id, name })}
                />
            )}
            <MusicDialogs
                page={page}
                youtube={{ open: youtubeOpen, setOpen: setYoutubeOpen }}
                track={{ editing, close: () => setEditing(null) }}
                playlist={{ target: naming, close: () => setNaming(null) }}
            />
        </CatalogShell>
    );
}
