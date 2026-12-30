import type { BattleScene, Prisma } from '@prisma/client';
import type { z } from 'zod';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { MAP_LIMITS } from '@/lib/constants/battle/map-limits';
import type { battleMapSchema } from '@/lib/schemas';
import { storedRecord } from '@/lib/schemas/stored-json';
import { campaignMapMaxSide } from '@/lib/server/battle-maps/campaign-limits';
import { getMap, getMapMeta } from '@/lib/server/battle-maps/library-service';
import { loadRules } from '@/lib/server/campaigns/rules/rules';
import { assertLoadedLimits } from '@/lib/server/content/campaign-limits';
import { ContentError } from '@/lib/server/content/errors';
import { zoneLimitValues } from '@/lib/server/content/system-limits';
import { resolveMapBackgroundForPersistence } from '@/lib/supabase/storage/battle-map-storage';
import {
    mergeLibraryHeader,
    pruneOutOfBounds,
} from '@/lib/utils/battle/map-storage/merge-header';
import { withoutEdges } from '@/lib/utils/battle/map-storage/persisted-map';
import {
    headerForOtherMap,
    materializeEdges,
} from '@/lib/utils/battle/map-storage/relink-scene';
import { toInputJson } from '@/lib/utils/common/records/json';
import type { BattleMapConfig } from '@/types/battle/grid';

export type LinkedMapDb = Parameters<typeof getMapMeta>[1] &
    Parameters<typeof campaignMapMaxSide>[1];

export async function linkedMapFor(
    db: LinkedMapDb,
    campaignId: string,
    mapId: string
) {
    const meta = await getMapMeta(mapId, db);

    if (!meta || meta.campaignId !== campaignId)
        throw new ContentError(API_ERRORS.BATTLE_MAP_NOT_FOUND, 404);

    if (
        Math.max(meta.cols, meta.rows) >
        (await campaignMapMaxSide(campaignId, db))
    )
        throw new ContentError(API_ERRORS.BATTLE_MAP_TOO_LARGE, 422);

    return {
        mapId,
        version: meta.version,
        header: toInputJson(meta.header),
    };
}

type PinnedMap = BattleMapConfig | null;

/** The new map columns for a PATCH that rebinds, re-pins or unlinks the library map of a prepared battle. */
export async function relinkData(
    db: LinkedMapDb,
    campaignId: string,
    row: Omit<BattleScene, 'settlement'>,
    pinned: PinnedMap,
    mapId: string | null
) {
    if (mapId === null) {
        if (!row.mapId) return null;

        const lib = await getMap(row.mapId, row.mapVersion ?? undefined);

        if (!lib) throw new ContentError(API_ERRORS.BATTLE_MAP_NOT_FOUND, 404);

        if (Math.max(lib.cols, lib.rows) > MAP_LIMITS.photoMaxSide)
            throw new ContentError(API_ERRORS.BATTLE_MAP_TOO_LARGE, 422);

        const inline = materializeEdges(
            pinned ?? (lib.map as BattleMapConfig),
            lib
        );

        if (!inline)
            throw new ContentError(API_ERRORS.BATTLE_MAP_TOO_MANY_EDGES, 422);

        return {
            map: toInputJson(inline),
            mapId: null,
            mapVersion: null,
        };
    }

    const linked = await linkedMapFor(db, campaignId, mapId);

    const library = storedRecord<BattleMapConfig>().parse(linked.header);

    let header = headerForOtherMap(pinned, library);

    if (row.mapId === mapId && pinned) {
        const old =
            row.mapVersion === linked.version
                ? library
                : ((await getMap(mapId, row.mapVersion ?? undefined))?.map as
                      | BattleMapConfig
                      | undefined);

        header = pruneOutOfBounds(
            mergeLibraryHeader(old ?? withoutEdges(pinned), library, pinned)
        );
    }

    return {
        map: toInputJson(header),
        mapId,
        mapVersion: linked.version,
    };
}

export async function mapForWrite(
    map: z.infer<typeof battleMapSchema> | null | undefined,
    campaignId: string,
    current?: Prisma.JsonValue
) {
    if (!map) return map;

    await assertLoadedLimits(
        async () => (await loadRules(campaignId)).system,
        zoneLimitValues(map),
        zoneLimitValues(current)
    );

    const previous =
        current &&
        typeof current === 'object' &&
        !Array.isArray(current) &&
        typeof current.background === 'string'
            ? current.background
            : null;

    const bg = await resolveMapBackgroundForPersistence(map.background, {
        campaignId,
        current: previous,
    });

    if (!bg.ok) throw new ContentError(bg.message, 400);

    return { ...map, background: bg.background ?? null };
}
