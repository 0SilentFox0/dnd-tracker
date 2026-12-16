'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Music, Plus } from 'lucide-react';

import { EmptyState, LoadingState } from '@/components/common/states';
import { ContentCopyButton } from '@/components/content-copy/ContentCopyButton';
import { HudPage, HudPageHeader } from '@/components/hud/page';
import { AddYoutubeTrackDialog } from '@/components/music/AddYoutubeTrackDialog';
import { EditTrackDialog } from '@/components/music/EditTrackDialog';
import { TrackGroups } from '@/components/music/TrackGroups';
import { UploadTrackButton } from '@/components/music/UploadTrackButton';
import { Button } from '@/components/ui/button';
import {
    MAX_TRACK_MB,
    TRACK_FORMATS_LABEL,
} from '@/lib/constants/music';
import { PLAN_LIMITS } from '@/lib/constants/plans';
import { useBilling } from '@/lib/hooks/billing';
import { useMusicLibrary } from '@/lib/hooks/music';
import { listGroupPrefixes } from '@/lib/utils/audio/playlist-groups';
import type { CampaignTrack } from '@/types/audio';

export function DMMusicPageClient({
    campaignId,
    initialTracks,
}: {
    campaignId: string;
    initialTracks: CampaignTrack[];
}) {
    const t = useTranslations('music');

    const library = useMusicLibrary(campaignId, initialTracks);

    const { billing } = useBilling();

    const maxTracks = billing?.limits.tracks ?? PLAN_LIMITS.free.tracks;

    const [youtubeOpen, setYoutubeOpen] = useState(false);

    const [editing, setEditing] = useState<CampaignTrack | null>(null);

    const full = library.tracks.length >= maxTracks;

    return (
        <HudPage width="list">
            <HudPageHeader
                title={t('page.title')}
                subtitle={t('page.subtitle', {
                    count: library.tracks.length,
                    max: maxTracks,
                    formats: TRACK_FORMATS_LABEL,
                    mb: MAX_TRACK_MB,
                })}
                actions={
                    <>
                        <ContentCopyButton
                            campaignId={campaignId}
                            kind="tracks"
                        />
                        <UploadTrackButton
                            onFile={(file) => void library.upload(file)}
                            pending={library.isBusy || full}
                        />
                        <Button
                            variant="outline"
                            onClick={() => setYoutubeOpen(true)}
                            disabled={full}
                            className="flex items-center gap-2"
                        >
                            <Plus className="h-4 w-4" />
                            YouTube
                        </Button>
                    </>
                }
            />
            {library.isLoading && library.tracks.length === 0 ? (
                <LoadingState count={4} label={t('page.loading')} />
            ) : library.tracks.length === 0 ? (
                <EmptyState
                    icon={Music}
                    title={t('page.emptyTitle')}
                    description={t('page.emptyDescription', {
                        formats: TRACK_FORMATS_LABEL,
                    })}
                />
            ) : (
                <div data-tour="music.library">
                    <TrackGroups
                        tracks={library.tracks}
                        busy={library.isBusy}
                        actions={{
                            onRename: library.rename,
                            onEdit: setEditing,
                            onDelete: (t) => void library.remove(t),
                            onMove: library.move,
                            onDuration: library.saveDuration,
                        }}
                    />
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
        </HudPage>
    );
}
