import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { MAP_LIMITS } from '@/lib/constants/battle/map-limits';
import { campaignMapMaxSide } from '@/lib/server/battle-maps/campaign-limits';
import { getMapMeta } from '@/lib/server/battle-maps/library-service';
import { loadOwned } from '@/lib/utils/api/access/load-owned';
import { requireDM } from '@/lib/utils/api/api-auth';
import { errorResponse } from '@/lib/utils/api/response/api-response';

/** The map for a DM whose campaign has the map library: what every editor of a map (art, terrain, tiles) needs. */
export async function requireLibraryMap(campaignId: string, mapId: string) {
    const access = await requireDM(campaignId);

    if (access instanceof NextResponse) return access;

    if ((await campaignMapMaxSide(campaignId)) < MAP_LIMITS.tileMaxSide)
        return errorResponse(API_ERRORS.FORBIDDEN, 403);

    return loadOwned(
        getMapMeta(mapId),
        campaignId,
        API_ERRORS.BATTLE_MAP_NOT_FOUND
    );
}
