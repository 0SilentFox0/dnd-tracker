import { NextResponse } from 'next/server';
import { z } from 'zod';

import '@/lib/server/systems/registry';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { battleMapSaveSchema } from '@/lib/schemas/battle-maps';
import { MAP_ART_LIMITS } from '@/lib/schemas/map-art';
import { terrainSaveSchema } from '@/lib/schemas/terrain';
import { ownedBattleMapBackgroundPath } from '@/lib/server/battle-maps/background-upload';
import {
    getMapMeta,
    withStoredBackground,
} from '@/lib/server/battle-maps/library-service';
import {
    getTerrain,
    saveBattleTerrain,
} from '@/lib/server/terrain/art-service';
import { terrainRecordResponse } from '@/lib/server/terrain/response';
import { requireDM } from '@/lib/utils/api/api-auth';
import { errorResponse, privateJson } from '@/lib/utils/api/api-response';
import { handleApiError } from '@/lib/utils/api/error-handler';
import { loadOwned } from '@/lib/utils/api/load-owned';
import { parseBody } from '@/lib/utils/api/parse-body';
import { gridOf } from '@/lib/utils/battle/grid';

type Ctx = { params: Promise<{ id: string; mapId: string }> };

const putSchema = terrainSaveSchema.extend({ save: battleMapSaveSchema });

export type BattleTerrainPutBody = z.infer<typeof putSchema>;

async function authorize(id: string, mapId: string) {
    const access = await requireDM(id);

    if (access instanceof NextResponse) return access;

    return loadOwned(getMapMeta(mapId), id, API_ERRORS.BATTLE_MAP_NOT_FOUND);
}

export async function GET(req: Request, { params }: Ctx) {
    const { id, mapId } = await params;

    const meta = await authorize(id, mapId);

    if (meta instanceof NextResponse) return meta;

    const record = await getTerrain({ battleMapId: mapId });

    return terrainRecordResponse(req, mapId, record);
}

export async function PUT(req: Request, { params }: Ctx) {
    const { id, mapId } = await params;

    const meta = await authorize(id, mapId);

    if (meta instanceof NextResponse) return meta;

    const body = await parseBody(putSchema, req, API_ERRORS.INVALID_BODY, {
        maxBytes: MAP_ART_LIMITS.bodyBytes,
    });

    if (body instanceof NextResponse) return body;

    if (gridOf(body.save.map) !== gridOf(meta.header))
        return errorResponse(API_ERRORS.BATTLE_MAP_GRID_LOCKED, 400);

    if (body.scene.masks.some((m) => !ownedBattleMapBackgroundPath(id, m)))
        return errorResponse(API_ERRORS.BATTLE_MAP_BACKGROUND_INVALID, 400);

    try {
        const save = await withStoredBackground(
            body.save,
            id,
            meta.header.background
        );

        return privateJson(await saveBattleTerrain(mapId, { ...body, save }));
    } catch (error) {
        return handleApiError(error, { action: 'battle terrain save', mapId });
    }
}
