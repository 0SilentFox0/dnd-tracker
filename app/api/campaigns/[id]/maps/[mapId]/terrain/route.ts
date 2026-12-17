import { NextResponse } from 'next/server';
import { z } from 'zod';

import '@/lib/server/systems/registry';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { battleMapSaveSchema } from '@/lib/schemas/battle-maps';
import { terrainSaveSchema } from '@/lib/schemas/terrain';
import { ownedBattleMapBackgroundPath } from '@/lib/server/battle-maps/background-upload';
import { getMapMeta } from '@/lib/server/battle-maps/library-service';
import {
    getTerrain,
    saveBattleTerrain,
} from '@/lib/server/terrain/art-service';
import { requireDM } from '@/lib/utils/api/api-auth';
import { errorResponse, privateJson } from '@/lib/utils/api/api-response';
import { handleApiError } from '@/lib/utils/api/error-handler';
import { ifNoneMatch, weakEtag } from '@/lib/utils/api/etag';
import { loadOwned } from '@/lib/utils/api/load-owned';
import { parseBody } from '@/lib/utils/api/parse-body';

type Ctx = { params: Promise<{ id: string; mapId: string }> };

const REVALIDATE = 'private, max-age=0, must-revalidate';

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

    const etag = weakEtag(
        mapId,
        'terrain',
        record.sceneVersion,
        record.bakedSceneVersion ?? 'none',
        record.bakedUrl ?? 'none'
    );

    const notModified = ifNoneMatch(req, etag);

    if (notModified) {
        notModified.headers.set('Cache-Control', REVALIDATE);

        return notModified;
    }

    return NextResponse.json(record, {
        headers: { ETag: etag, 'Cache-Control': REVALIDATE },
    });
}

export async function PUT(req: Request, { params }: Ctx) {
    const { id, mapId } = await params;

    const meta = await authorize(id, mapId);

    if (meta instanceof NextResponse) return meta;

    const body = await parseBody(putSchema, req);

    if (body instanceof NextResponse) return body;

    if (body.scene.masks.some((m) => !ownedBattleMapBackgroundPath(id, m)))
        return errorResponse(API_ERRORS.BATTLE_MAP_BACKGROUND_INVALID, 400);

    try {
        return privateJson(await saveBattleTerrain(mapId, body));
    } catch (error) {
        return handleApiError(error, { action: 'battle terrain save', mapId });
    }
}
