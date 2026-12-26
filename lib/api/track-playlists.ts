import {
    campaignDelete,
    campaignGet,
    campaignPatch,
    campaignPost,
    campaignPut,
} from './client';

import type { TrackPlaylist } from '@/types/media/audio';

const BASE = '/track-playlists';

export const getTrackPlaylists = (campaignId: string) =>
    campaignGet<TrackPlaylist[]>(campaignId, BASE, { cache: 'no-store' });

export const createTrackPlaylist = (campaignId: string, name: string) =>
    campaignPost<TrackPlaylist>(campaignId, BASE, { name });

export const renameTrackPlaylist = (
    campaignId: string,
    playlistId: string,
    name: string
) => campaignPatch<TrackPlaylist>(campaignId, `${BASE}/${playlistId}`, { name });

export const deleteTrackPlaylist = (campaignId: string, playlistId: string) =>
    campaignDelete<{ ok: true }>(campaignId, `${BASE}/${playlistId}`);

export const setTrackPlaylistItems = (
    campaignId: string,
    playlistId: string,
    trackIds: string[]
) =>
    campaignPut<TrackPlaylist>(campaignId, `${BASE}/${playlistId}`, {
        trackIds,
    });
