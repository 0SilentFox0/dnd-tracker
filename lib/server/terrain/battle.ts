import type { Prisma } from '@prisma/client';

import { API_ERRORS } from '@/lib/constants/api-errors';
import type { BattleMapSaveInput } from '@/lib/schemas/battle-maps';
import { removeUnreferencedBackgrounds } from '@/lib/server/battle-maps/background-cleanup';
import { removeBattleMapBackgroundFiles } from '@/lib/server/battle-maps/background-upload';
import {
    getMap,
    lockMapRow,
    saveMapTx,
} from '@/lib/server/battle-maps/library-service';
import { ContentError } from '@/lib/server/content/errors';
import type { TerrainBinding } from '@/lib/server/terrain/binding';

export const battleBinding: TerrainBinding & {
    currentSave(mapId: string): Promise<BattleMapSaveInput>;
} = {
    async lock(tx: Prisma.TransactionClient, mapId) {
        await lockMapRow(tx, mapId, 'update');

        const row = await tx.battleMap.findUnique({
            where: { id: mapId },
            select: { campaignId: true },
        });

        return row?.campaignId ?? null;
    },

    async currentSave(mapId) {
        const map = await getMap(mapId);

        if (!map) throw new ContentError(API_ERRORS.BATTLE_MAP_NOT_FOUND, 404);

        return {
            name: map.name,
            map: map.map,
            walls: map.walls,
            bars: map.bars,
            expectedVersion: map.version,
        } as BattleMapSaveInput;
    },

    async applyBake(tx, mapId, input) {
        const save = await battleBinding.currentSave(mapId);

        const {
            gridOffset: _o,
            backgroundCols: _c,
            backgroundRows: _r,
            ...map
        } = save.map;

        const { released } = await saveMapTx(
            tx,
            mapId,
            { ...save, map: { ...map, background: input.bakedUrl } },
            { artBaked: true }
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
