import { NextResponse } from 'next/server';

import '@/lib/server/systems/registry';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { terrainBakeSchema } from '@/lib/schemas/terrain';
import { bakeTerrain } from '@/lib/server/terrain/art-service';
import { ownedMap } from '@/lib/server/world/map-handlers';
import { ownedTerrainMaskPath, ownedWorldMapPath } from '@/lib/supabase/world-map-storage';
import { errorResponse, privateJson } from '@/lib/utils/api/api-response';
import { withDM } from '@/lib/utils/api/as-dm';
import { parseBody } from '@/lib/utils/api/parse-body';

type Ctx = { params: Promise<{ id: string; mapId: string }> };

export async function POST(req: Request, { params }: Ctx) {
    const { id, mapId } = await params;

    return withDM(id, 'bake world terrain', async () => {
        const owned = await ownedMap(id, mapId);

        if (owned instanceof NextResponse) return owned;

        const body = await parseBody(terrainBakeSchema, req);

        if (body instanceof NextResponse) return body;

        if (
            !ownedWorldMapPath(id, body.bakedUrl) ||
            (body.animUrl && !ownedTerrainMaskPath(id, body.animUrl))
        )
            return errorResponse(API_ERRORS.WORLD_IMAGE_FOREIGN, 400);

        return privateJson(await bakeTerrain({ worldMapId: mapId }, body));
    });
}
