import { after } from 'next/server';
import type { Prisma } from '@prisma/client';

import { WORLD_MAPS_BUCKET } from '@/lib/constants/campaign/world';
import type { TerrainBinding } from '@/lib/server/terrain/binding';
import {
    terrainFileInUse,
    worldImageInUse,
} from '@/lib/server/world/map/store';
import { publishWorldChanged } from '@/lib/server/world/world-events';
import {
    ownedTerrainMaskPath,
    removeTerrainMaskFiles,
    removeWorldMapFiles,
} from '@/lib/supabase/storage/world-map-storage';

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

    // a stale bake names files itself, so they may belong to another map
    async removeReleased(campaignId, urls) {
        const unused: string[] = [];

        for (const url of urls)
            if (
                !(await terrainFileInUse(url)) &&
                !(await worldImageInUse(campaignId, url))
            )
                unused.push(url);

        const isMask = (url: string) => !!ownedTerrainMaskPath(campaignId, url);

        const masks = unused.filter(isMask);

        const pictures = unused.filter((url) => !isMask(url));

        if (masks.length) after(() => removeTerrainMaskFiles(campaignId, masks));

        if (pictures.length)
            after(() => removeWorldMapFiles(campaignId, pictures));
    },

    announce(campaignId, mapId) {
        publishWorldChanged(campaignId, mapId, { kind: 'picture' });
    },
};
