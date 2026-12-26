import { uploadBattleMapBackground } from './battle-map-background';
import { campaignGet, campaignPost, campaignPut } from './client';
import { uploadTerrainMaskImage, uploadWorldMapImage } from './world';

import type { BattleMapSaveInput } from '@/lib/schemas/maps/battle-maps';
import { rethrowNetworkError } from '@/lib/utils/api/network-error';
import type {
    TerrainArtRecord,
    TerrainOwnerRef,
    TerrainScene,
} from '@/types/maps/terrain';

export interface TerrainSaveBody {
    scene: TerrainScene;
    expectedSceneVersion: number;
    save?: BattleMapSaveInput;
}

export interface TerrainBakeBody {
    sceneVersion: number;
    bakedUrl: string;
    animUrl?: string;
    width: number;
    height: number;
}

export interface TerrainBakeResult {
    stale: boolean;
    record: TerrainArtRecord;
}

const pathOf = (ref: TerrainOwnerRef) =>
    ref.kind === 'world'
        ? `/world/maps/${ref.mapId}/terrain`
        : `/maps/${ref.mapId}/terrain`;

export const getTerrainScene = (ref: TerrainOwnerRef) =>
    campaignGet<TerrainArtRecord>(ref.campaignId, pathOf(ref));

export async function putTerrainScene(
    ref: TerrainOwnerRef,
    body: TerrainSaveBody
): Promise<TerrainArtRecord> {
    const res = await campaignPut<
        TerrainArtRecord | { terrain: TerrainArtRecord }
    >(ref.campaignId, pathOf(ref), body);

    return 'terrain' in res ? res.terrain : res;
}

export const postTerrainBake = (ref: TerrainOwnerRef, body: TerrainBakeBody) =>
    campaignPost<TerrainBakeResult>(
        ref.campaignId,
        `${pathOf(ref)}/bake`,
        body
    );

export const uploadTerrainImage = (ref: TerrainOwnerRef, blob: Blob) =>
    ref.kind === 'world'
        ? uploadWorldMapImage(ref.campaignId, blob, (message) => message)
        : uploadBattleMapBackground(ref.campaignId, blob);

export const uploadTerrainMask = (ref: TerrainOwnerRef, blob: Blob) =>
    ref.kind === 'world'
        ? uploadTerrainMaskImage(ref.campaignId, blob, (message) => message)
        : uploadBattleMapBackground(ref.campaignId, blob);

export async function fetchMaskBlob(url: string): Promise<Blob> {
    const res = await fetch(url).catch(rethrowNetworkError);

    if (!res.ok) throw new Error(`Mask fetch failed: ${res.status}`);

    return res.blob();
}
