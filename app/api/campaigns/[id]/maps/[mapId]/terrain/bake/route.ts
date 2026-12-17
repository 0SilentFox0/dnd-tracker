import { NextResponse } from 'next/server';

import '@/lib/server/systems/registry';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { terrainBakeSchema } from '@/lib/schemas/terrain';
import { ownedBattleMapBackgroundPath } from '@/lib/server/battle-maps/background-upload';
import { getMapMeta } from '@/lib/server/battle-maps/library-service';
import { bakeTerrain } from '@/lib/server/terrain/art-service';
import { requireDM } from '@/lib/utils/api/api-auth';
import { errorResponse, privateJson } from '@/lib/utils/api/api-response';
import { handleApiError } from '@/lib/utils/api/error-handler';
import { loadOwned } from '@/lib/utils/api/load-owned';
import { parseBody } from '@/lib/utils/api/parse-body';

type Ctx = { params: Promise<{ id: string; mapId: string }> };

export async function POST(req: Request, { params }: Ctx) {
    const { id, mapId } = await params;

    const access = await requireDM(id);

    if (access instanceof NextResponse) return access;

    const meta = await loadOwned(
        getMapMeta(mapId),
        id,
        API_ERRORS.BATTLE_MAP_NOT_FOUND
    );

    if (meta instanceof NextResponse) return meta;

    const body = await parseBody(terrainBakeSchema, req);

    if (body instanceof NextResponse) return body;

    if (
        !ownedBattleMapBackgroundPath(id, body.bakedUrl) ||
        (body.animUrl && !ownedBattleMapBackgroundPath(id, body.animUrl))
    )
        return errorResponse(API_ERRORS.BATTLE_MAP_BACKGROUND_INVALID, 400);

    try {
        return privateJson(await bakeTerrain({ battleMapId: mapId }, body));
    } catch (error) {
        return handleApiError(error, { action: 'battle terrain bake', mapId });
    }
}
