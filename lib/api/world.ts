import {
    campaignDelete,
    campaignGet,
    campaignPatch,
    campaignPost,
    campaignPut,
} from './client';

import { YEAR_CACHE_SECONDS } from '@/lib/constants/platform/storage';
import { createClient } from '@/lib/supabase/client';
import { readableMessage } from '@/lib/utils/api/network-error';
import type {
    CreateEnemyData,
    CreateSessionData,
    CreateWorldLayerData,
    CreateWorldMapData,
    CreateWorldMarkerData,
    CreateWorldNoteData,
    DeleteWorldLayerMode,
    EnterRequest,
    ExitRequest,
    RestRequest,
    TravelRequest,
    UpdateEnemyData,
    UpdateSessionData,
    UpdateWorldLayerData,
    UpdateWorldMapData,
    UpdateWorldMarkerData,
    WorldEnemyPin,
    WorldHero,
    WorldLayer,
    WorldMap,
    WorldMapDetail,
    WorldMapSummary,
    WorldMarker,
    WorldNote,
    WorldSession,
    WorldTrailData,
    WorldTravelEntry,
    WorldUploadRequest,
    WorldView,
} from '@/types/campaign/world';
import type {
    LocationPageResponse,
    LocationPageSaveResponse,
    LocationPageUpdate,
} from '@/types/campaign/world-location';
import type { SlideUploadTicket } from '@/types/media/show';

export const getWorldMaps = (campaignId: string) =>
    campaignGet<WorldMapSummary[]>(campaignId, '/world/maps', {
        cache: 'no-store',
    });

export const getWorldMap = (campaignId: string, mapId: string) =>
    campaignGet<WorldMapDetail>(campaignId, `/world/maps/${mapId}`, {
        cache: 'no-store',
    });

export const createWorldMap = (campaignId: string, data: CreateWorldMapData) =>
    campaignPost<WorldMap>(campaignId, '/world/maps', data);

export const updateWorldMap = (
    campaignId: string,
    mapId: string,
    data: UpdateWorldMapData
) => campaignPatch<WorldMap>(campaignId, `/world/maps/${mapId}`, data);

export const deleteWorldMap = (campaignId: string, mapId: string) =>
    campaignDelete<{ ok: true }>(campaignId, `/world/maps/${mapId}`);

export const createWorldMarker = (
    campaignId: string,
    data: CreateWorldMarkerData
) => campaignPost<WorldMarker>(campaignId, '/world/markers', data);

export const updateWorldMarker = (
    campaignId: string,
    markerId: string,
    data: UpdateWorldMarkerData
) => campaignPatch<WorldMarker>(campaignId, `/world/markers/${markerId}`, data);

export const deleteWorldMarker = (campaignId: string, markerId: string) =>
    campaignDelete<{ ok: true }>(campaignId, `/world/markers/${markerId}`);

/** The file goes from the browser straight to Storage: the request body to Vercel is capped at 4.5 MB. */
async function uploadWorldImage(
    campaignId: string,
    blob: Blob,
    uploadFailed: (message: string) => string,
    kind: NonNullable<WorldUploadRequest['kind']>
): Promise<string> {
    const request: WorldUploadRequest = {
        size: blob.size,
        contentType: blob.type as WorldUploadRequest['contentType'],
        kind,
    };

    const ticket = await campaignPost<SlideUploadTicket>(
        campaignId,
        '/world/upload-url',
        request
    );

    const { error } = await createClient()
        .storage.from(ticket.bucket)
        .uploadToSignedUrl(ticket.path, ticket.token, blob, {
            contentType: ticket.contentType,
            cacheControl: YEAR_CACHE_SECONDS,
        });

    if (error) throw new Error(uploadFailed(readableMessage(error.message)));

    return ticket.publicUrl;
}

export const uploadWorldMapImage = (
    campaignId: string,
    blob: Blob,
    uploadFailed: (message: string) => string
) => uploadWorldImage(campaignId, blob, uploadFailed, 'map');

export const uploadLocationImage = (
    campaignId: string,
    blob: Blob,
    uploadFailed: (message: string) => string
) => uploadWorldImage(campaignId, blob, uploadFailed, 'location');

export const uploadUnitProfileImage = (
    campaignId: string,
    blob: Blob,
    uploadFailed: (message: string) => string
) => uploadWorldImage(campaignId, blob, uploadFailed, 'unitProfile');

export const uploadSpellProfileImage = (
    campaignId: string,
    blob: Blob,
    uploadFailed: (message: string) => string
) => uploadWorldImage(campaignId, blob, uploadFailed, 'spellProfile');

export const uploadCampaignLoreImage = (
    campaignId: string,
    blob: Blob,
    uploadFailed: (message: string) => string
) => uploadWorldImage(campaignId, blob, uploadFailed, 'campaignLore');

export const uploadTerrainMaskImage = (
    campaignId: string,
    blob: Blob,
    uploadFailed: (message: string) => string
) => uploadWorldImage(campaignId, blob, uploadFailed, 'terrainMask');

export const getLocationPage = (campaignId: string, markerId: string) =>
    campaignGet<LocationPageResponse>(
        campaignId,
        `/world/markers/${markerId}/page`,
        { cache: 'no-store' }
    );

export const saveLocationPage = (
    campaignId: string,
    markerId: string,
    data: LocationPageUpdate
) =>
    campaignPut<LocationPageSaveResponse>(
        campaignId,
        `/world/markers/${markerId}/page`,
        data
    );

export const getEnemyPage = (campaignId: string, enemyId: string) =>
    campaignGet<LocationPageResponse>(
        campaignId,
        `/world/enemies/${enemyId}/page`,
        { cache: 'no-store' }
    );

export const saveEnemyPage = (
    campaignId: string,
    enemyId: string,
    data: LocationPageUpdate
) =>
    campaignPut<LocationPageSaveResponse>(
        campaignId,
        `/world/enemies/${enemyId}/page`,
        data
    );

export const discardWorldMapUpload = (campaignId: string, imageUrl: string) =>
    campaignPost<{ ok: true }>(campaignId, '/world/discard-upload', {
        imageUrl,
    });

export const getWorldView = (
    campaignId: string,
    {
        mapId,
        asHeroId,
        asParty,
    }: { mapId: string; asHeroId?: string; asParty?: boolean }
) => {
    const query = new URLSearchParams({
        mapId,
        ...(asHeroId ? { asHeroId } : {}),
        ...(asParty ? { asParty: '1' } : {}),
    });

    // the server answers 304 to an unchanged view
    return campaignGet<WorldView>(campaignId, `/world/view?${query}`, {
        cache: 'no-cache',
    });
};

type TravelResult = { ok: true; positions: WorldHero[] };

export const travelHeroes = (campaignId: string, data: TravelRequest) =>
    campaignPost<TravelResult>(campaignId, '/world/travel', data);

export const enterMarker = (campaignId: string, data: EnterRequest) =>
    campaignPost<TravelResult>(campaignId, '/world/enter', data);

export const exitMap = (campaignId: string, data: ExitRequest) =>
    campaignPost<TravelResult>(campaignId, '/world/exit', data);

export const getTravelLog = (campaignId: string) =>
    campaignGet<WorldTravelEntry[]>(campaignId, '/world/log', {
        cache: 'no-store',
    });

export const createWorldNote = (
    campaignId: string,
    data: CreateWorldNoteData
) => campaignPost<WorldNote>(campaignId, '/world/notes', data);

export const updateWorldNote = (
    campaignId: string,
    noteId: string,
    data: Partial<Pick<WorldNote, 'text' | 'visibility'>>
) => campaignPatch<WorldNote>(campaignId, `/world/notes/${noteId}`, data);

export const deleteWorldNote = (campaignId: string, noteId: string) =>
    campaignDelete<{ ok: true }>(campaignId, `/world/notes/${noteId}`);

export const restHeroes = (campaignId: string, data: RestRequest) =>
    campaignPost<{ ok: true; applied: boolean }>(
        campaignId,
        '/world/rest',
        data
    );

export const getSessions = (campaignId: string) =>
    campaignGet<WorldSession[]>(campaignId, '/world/sessions', {
        cache: 'no-store',
    });

export const startSession = (campaignId: string, data: CreateSessionData) =>
    campaignPost<WorldSession>(campaignId, '/world/sessions', data);

export const updateSession = (
    campaignId: string,
    id: string,
    data: UpdateSessionData
) => campaignPatch<WorldSession>(campaignId, `/world/sessions/${id}`, data);

export const deleteSession = (campaignId: string, id: string) =>
    campaignDelete<{ ok: true }>(campaignId, `/world/sessions/${id}`);

export const getTrail = (campaignId: string, mapId: string) =>
    campaignGet<WorldTrailData>(
        campaignId,
        `/world/trail?mapId=${encodeURIComponent(mapId)}`,
        { cache: 'no-store' }
    );

export const createEnemy = (
    campaignId: string,
    mapId: string,
    data: CreateEnemyData
) =>
    campaignPost<WorldEnemyPin>(
        campaignId,
        `/world/maps/${mapId}/enemies`,
        data
    );

export const updateEnemy = (
    campaignId: string,
    mapId: string,
    id: string,
    data: UpdateEnemyData
) =>
    campaignPatch<WorldEnemyPin>(
        campaignId,
        `/world/maps/${mapId}/enemies/${id}`,
        data
    );

export const deleteEnemy = (campaignId: string, mapId: string, id: string) =>
    campaignDelete<{ ok: true }>(
        campaignId,
        `/world/maps/${mapId}/enemies/${id}`
    );

export const createWorldLayer = (campaignId: string, data: CreateWorldLayerData) =>
    campaignPost<WorldLayer>(
        campaignId,
        `/world/maps/${data.mapId}/layers`,
        data
    );

export const updateWorldLayer = (
    campaignId: string,
    id: string,
    data: UpdateWorldLayerData
) => campaignPatch<WorldLayer>(campaignId, `/world/layers/${id}`, data);

export const setWorldLayerHeroes = (
    campaignId: string,
    id: string,
    heroIds: string[]
) =>
    campaignPut<WorldLayer>(campaignId, `/world/layers/${id}/heroes`, {
        heroIds,
    });

export const deleteWorldLayer = (
    campaignId: string,
    id: string,
    mode?: DeleteWorldLayerMode
) =>
    campaignDelete<{ ok: true }>(
        campaignId,
        `/world/layers/${id}${mode ? `?markers=${mode}` : ''}`
    );
