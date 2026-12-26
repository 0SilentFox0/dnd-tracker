import { NextResponse } from 'next/server';

import '@/lib/server/systems/registry';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { terrainBakeSchema } from '@/lib/schemas/maps/terrain';
import { ownedBattleMapBackgroundPath } from '@/lib/server/battle-maps/background-upload';
import { requireLibraryMap } from '@/lib/server/battle-maps/library-access';
import { bakeTerrain } from '@/lib/server/terrain/art-service';
import { parseBody } from '@/lib/utils/api/request/parse-body';
import {
    errorResponse,
    privateJson,
} from '@/lib/utils/api/response/api-response';
import { handleApiError } from '@/lib/utils/api/response/error-handler';

type Ctx = { params: Promise<{ id: string; mapId: string }> };

export async function POST(req: Request, { params }: Ctx) {
    const { id, mapId } = await params;

    const meta = await requireLibraryMap(id, mapId);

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
