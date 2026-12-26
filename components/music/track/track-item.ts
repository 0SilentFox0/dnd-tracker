import type { CampaignTrack, TrackPlaylist } from '@/types/media/audio';

export const TRACK_DRAG_TYPE = 'application/x-critnest-track';

export interface TrackItemActions {
    onToggle(): void;
    onRename(title: string): void;
    onEdit(): void;
    onDelete(): void;
    onFavorite(value: boolean): void;
    onMove(dir: -1 | 1): void;
    onAddToPlaylist(playlistId: string): void;
    onRemoveFromPlaylist?(): void;
    onDuration?(sec: number): void;
}

export interface TrackItemState {
    playing: boolean;
    failed: boolean;
    progress: number | null;
    canEarlier: boolean;
    canLater: boolean;
    index: number;
    tourSource: boolean;
}

export interface TrackItemProps {
    track: CampaignTrack;
    state: TrackItemState;
    actions: TrackItemActions;
    playlists: TrackPlaylist[];
}
