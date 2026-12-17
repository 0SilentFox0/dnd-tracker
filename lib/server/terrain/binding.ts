import type { Prisma } from '@prisma/client';

export interface TerrainBakeInput {
    sceneVersion: number;
    bakedUrl: string;
    animUrl?: string;
    width: number;
    height: number;
}

export interface TerrainBinding {
    /** Row-locks the owning map; null when it does not exist. */
    lock(tx: Prisma.TransactionClient, mapId: string): Promise<string | null>;
    /** Applies the baked image to the map in the same transaction; returns image URLs it released. */
    applyBake(
        tx: Prisma.TransactionClient,
        mapId: string,
        input: TerrainBakeInput
    ): Promise<string[]>;
    removeMasks(campaignId: string, urls: string[]): Promise<void>;
    removeReleasedImages(campaignId: string, urls: string[]): Promise<void>;
    announce(campaignId: string, mapId: string): void;
}
