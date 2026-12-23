import type { Prisma } from '@prisma/client';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import type { BattleMapSaveInput } from '@/lib/schemas/battle-maps';
import { storedRecord } from '@/lib/schemas/stored-json';
import { assembleGeometry } from '@/lib/server/battle-maps/assemble';
import { removeUnreferencedBackgrounds } from '@/lib/server/battle-maps/background-cleanup';
import {
    ownedBattleMapBackgroundPath,
    removeBattleMapBackgroundFiles,
} from '@/lib/server/battle-maps/background-upload';
import {
    lockMapRow,
    saveMapTx,
} from '@/lib/server/battle-maps/library-service';
import type { Header } from '@/lib/server/battle-maps/library-service/shared';
import { ContentError } from '@/lib/server/content/errors';
import type { TerrainBinding } from '@/lib/server/terrain/binding';
import { BATTLE_MAPS_BUCKET } from '@/lib/supabase/battle-map-storage';

function withAnim(header: Header, animUrl: string | undefined): Header {
    const { terrainAnimUrl: _stale, ...rest } = header;

    return animUrl ? { ...rest, terrainAnimUrl: animUrl } : rest;
}

export const battleBinding: TerrainBinding = {
    bucket: BATTLE_MAPS_BUCKET,

    maskPath: ownedBattleMapBackgroundPath,

    async showsAny(campaignId, urls) {
        const map = await prisma.battleMap.findFirst({
            where: {
                campaignId,
                OR: urls.flatMap((equals) => [
                    { header: { path: ['background'], equals } },
                    { header: { path: ['terrainAnimUrl'], equals } },
                ]),
            },
            select: { id: true },
        });

        return !!map;
    },

    async lock(tx: Prisma.TransactionClient, mapId) {
        await lockMapRow(tx, mapId, 'update');

        const row = await tx.battleMap.findUnique({
            where: { id: mapId },
            select: { campaignId: true },
        });

        return row?.campaignId ?? null;
    },

    async applyBake(tx, mapId, input) {
        const row = await tx.battleMap.findUniqueOrThrow({
            where: { id: mapId },
            select: { name: true, mapVersion: true, header: true },
        });

        const snapshot = await tx.battleMapVersion.findUnique({
            where: { mapId_version: { mapId, version: row.mapVersion } },
        });

        if (!snapshot) throw new ContentError(API_ERRORS.BATTLE_MAP_CONFLICT, 409);

        const header = storedRecord<Header>().parse(row.header);

        const { chunks } = storedRecord<{ chunks: Record<string, string> }>().parse(
            snapshot.payload
        );

        const { walls, bars } = assembleGeometry(header, chunks);

        const { released } = await saveMapTx(
            tx,
            mapId,
            {
                name: row.name,
                map: withAnim({ ...header, background: input.bakedUrl }, input.animUrl),
                walls,
                bars,
                expectedVersion: row.mapVersion,
            } as BattleMapSaveInput,
            { artBaked: true, terrainBaked: true }
        );

        return released.urls.flatMap((u) => u ?? []);
    },

    async removeMasks(campaignId, urls) {
        await removeBattleMapBackgroundFiles(campaignId, urls);
    },

    async removeReleasedImages(campaignId, urls) {
        await removeUnreferencedBackgrounds(campaignId, urls);
    },

    announce() {},
};
