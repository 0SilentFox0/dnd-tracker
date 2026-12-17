import { NextResponse } from 'next/server';

import '@/lib/server/systems/registry';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { terrainSaveSchema } from '@/lib/schemas/terrain';
import { getTerrain, saveTerrain } from '@/lib/server/terrain/art-service';
import { ownedMap } from '@/lib/server/world/map-handlers';
import { ownedWorldMapPath } from '@/lib/supabase/world-map-storage';
import { errorResponse, privateJson } from '@/lib/utils/api/api-response';
import { withDM } from '@/lib/utils/api/as-dm';
import { ifNoneMatch, weakEtag } from '@/lib/utils/api/etag';
import { parseBody } from '@/lib/utils/api/parse-body';

type Ctx = { params: Promise<{ id: string; mapId: string }> };

const REVALIDATE = 'private, max-age=0, must-revalidate';

export async function GET(req: Request, { params }: Ctx) {
    const { id, mapId } = await params;

    return withDM(id, 'get world terrain', async () => {
        const owned = await ownedMap(id, mapId);

        if (owned instanceof NextResponse) return owned;

        const record = await getTerrain({ worldMapId: mapId });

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

            return notModified as NextResponse;
        }

        return NextResponse.json(record, {
            headers: { ETag: etag, 'Cache-Control': REVALIDATE },
        });
    });
}

export async function PUT(req: Request, { params }: Ctx) {
    const { id, mapId } = await params;

    return withDM(id, 'save world terrain', async () => {
        const owned = await ownedMap(id, mapId);

        if (owned instanceof NextResponse) return owned;

        const body = await parseBody(terrainSaveSchema, req);

        if (body instanceof NextResponse) return body;

        if (body.scene.masks.some((m) => !ownedWorldMapPath(id, m)))
            return errorResponse(API_ERRORS.WORLD_IMAGE_FOREIGN, 400);

        return privateJson(await saveTerrain({ worldMapId: mapId }, body));
    });
}
