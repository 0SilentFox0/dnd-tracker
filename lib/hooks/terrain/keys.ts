import type { TerrainOwnerRef } from '@/types/terrain';

export const terrainKeys = {
    scene: (ref: TerrainOwnerRef) =>
        ['terrain', ref.kind, ref.campaignId, ref.mapId] as const,
    masks: (urls: string[]) => ['terrain', 'masks', ...urls] as const,
};
