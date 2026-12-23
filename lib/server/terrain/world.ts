import { after } from 'next/server';
import type { Prisma } from '@prisma/client';

import { WORLD_MAPS_BUCKET } from '@/lib/constants/world';
import type { TerrainBinding } from '@/lib/server/terrain/binding';
import { worldImageInUse } from '@/lib/server/world/map-store';
import { publishWorldChanged } from '@/lib/server/world/world-events';
import {
    ownedTerrainMaskPath,
    removeTerrainMaskFiles,
    removeWorldMapFiles,
} from '@/lib/supabase/world-map-storage';

export const worldBinding: TerrainBinding = {
    bucket: WORLD_MAPS_BUCKET,

    maskPath: ownedTerrainMaskPath,

    // map pictures live in another folder than masks
    showsAny: async () => false,

    async lock(tx: Prisma.TransactionClient, mapId) {
        const rows = await tx.$queryRaw<{ campaignId: string }[]>`
            SELECT "campaignId" FROM world_maps WHERE id = ${mapId} FOR UPDATE`;

        return rows[0]?.campaignId ?? null;
    },

    async applyBake(tx, mapId, input) {
        const old = await tx.worldMap.findUniqueOrThrow({
            where: { id: mapId },
            select: { imageUrl: true },
        });

        await tx.worldMap.update({
            where: { id: mapId },
            data: {
                imageUrl: input.bakedUrl,
                width: input.width,
                height: input.height,
            },
        });

        return [old.imageUrl];
    },

    async removeMasks(campaignId, urls) {
        await removeTerrainMaskFiles(campaignId, urls);
    },

    async removeReleasedImages(campaignId, urls) {
        const unused: string[] = [];

        const terrainFiles = urls.filter((url) =>
            ownedTerrainMaskPath(campaignId, url)
        );

        if (terrainFiles.length)
            after(() => removeTerrainMaskFiles(campaignId, terrainFiles));

        for (const url of urls.filter((u) => !terrainFiles.includes(u)))
            if (!(await worldImageInUse(campaignId, url))) unused.push(url);

        if (unused.length)
            after(() => removeWorldMapFiles(campaignId, unused));
    },

    announce(campaignId, mapId) {
        publishWorldChanged(campaignId, mapId, { kind: 'picture' });
    },
};
