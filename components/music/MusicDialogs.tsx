'use client';

import { AddYoutubeTrackDialog } from './AddYoutubeTrackDialog';
import { EditTrackDialog } from './EditTrackDialog';
import {
    PlaylistNameDialog,
    type PlaylistNameTarget,
} from './PlaylistNameDialog';

import type { useMusicPage } from '@/lib/hooks/music';
import { listGroupPrefixes } from '@/lib/utils/audio/playlist-groups';
import type { CampaignTrack } from '@/types/media/audio';

export function MusicDialogs({
    page: { library, collections },
    youtube,
    track,
    playlist,
}: {
    page: ReturnType<typeof useMusicPage>;
    youtube: { open: boolean; setOpen(open: boolean): void };
    track: { editing: CampaignTrack | null; close(): void };
    playlist: { target: PlaylistNameTarget | null; close(): void };
}) {
    return (
        <>
            <EditTrackDialog
                track={track.editing}
                onClose={track.close}
                onSave={library.update}
                pending={library.isBusy}
                groups={listGroupPrefixes(library.tracks)}
            />
            <AddYoutubeTrackDialog
                open={youtube.open}
                onOpenChange={youtube.setOpen}
                onSubmit={library.addYoutube}
                pending={library.isBusy}
            />
            <PlaylistNameDialog
                target={playlist.target}
                onClose={playlist.close}
                onSubmit={(target, name) =>
                    target.id
                        ? collections.actions.rename(target.id, name)
                        : collections.actions.create(name)
                }
            />
        </>
    );
}
