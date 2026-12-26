import type { Prisma } from '@prisma/client';

import type { TerrainScene } from '@/types/maps/terrain';

export interface TerrainBakeInput {
    sceneVersion: number;
    bakedUrl: string;
    animUrl?: string;
    width: number;
    height: number;
}

export interface TerrainBinding {
    bucket: string;
    /** Storage path of a mask URL inside this campaign's folder; null for any other URL. */
    maskPath(campaignId: string, url: string): string | null;
    /** True when a map of the campaign shows one of these files as its picture. */
    showsAny(campaignId: string, urls: string[]): Promise<boolean>;
    /** Row-locks the owning map; null when it does not exist. */
    lock(tx: Prisma.TransactionClient, mapId: string): Promise<string | null>;
    /** Applies the image baked from `scene` to the map in the same transaction; returns image URLs it released. */
    applyBake(
        tx: Prisma.TransactionClient,
        mapId: string,
        input: TerrainBakeInput,
        scene: TerrainScene | null
    ): Promise<string[]>;
    /** Deletes the files, masks and pictures alike, that no map uses any more. */
    removeReleased(campaignId: string, urls: string[]): Promise<void>;
    announce(campaignId: string, mapId: string): void;
}
