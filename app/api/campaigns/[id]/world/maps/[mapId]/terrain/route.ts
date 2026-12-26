import { NextResponse } from 'next/server';

import '@/lib/server/systems/registry';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { BODY_LIMITS } from '@/lib/constants/platform/body-limits';
import { terrainSaveSchema } from '@/lib/schemas/maps/terrain';
import { getTerrain, saveTerrain } from '@/lib/server/terrain/art-service';
import { terrainRecordResponse } from '@/lib/server/terrain/response';
import { ownedMap } from '@/lib/server/world/map/handlers';
import { ownedTerrainMaskPath } from '@/lib/supabase/storage/world-map-storage';
import { withDM } from '@/lib/utils/api/access/as-dm';
import { parseBody } from '@/lib/utils/api/request/parse-body';
import {
    errorResponse,
    privateJson,
} from '@/lib/utils/api/response/api-response';

type Ctx = { params: Promise<{ id: string; mapId: string }> };

export async function GET(req: Request, { params }: Ctx) {
    const { id, mapId } = await params;

    return withDM(id, 'get world terrain', async () => {
        const owned = await ownedMap(id, mapId);

        if (owned instanceof NextResponse) return owned;

        const record = await getTerrain({ worldMapId: mapId });

        return terrainRecordResponse(req, mapId, record);
    });
}

export async function PUT(req: Request, { params }: Ctx) {
    const { id, mapId } = await params;

    return withDM(id, 'save world terrain', async () => {
        const owned = await ownedMap(id, mapId);

        if (owned instanceof NextResponse) return owned;

        const body = await parseBody(terrainSaveSchema, req, undefined, {
            maxBytes: BODY_LIMITS.worldTerrain,
        });

        if (body instanceof NextResponse) return body;

        if (body.scene.masks.some((m) => !ownedTerrainMaskPath(id, m)))
            return errorResponse(API_ERRORS.WORLD_IMAGE_FOREIGN, 400);

        return privateJson(await saveTerrain({ worldMapId: mapId }, body));
    });
}
