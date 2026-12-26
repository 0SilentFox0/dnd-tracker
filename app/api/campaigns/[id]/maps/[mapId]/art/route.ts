import { NextResponse } from 'next/server';

import '@/lib/server/systems/registry';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { BODY_LIMITS } from '@/lib/constants/platform/body-limits';
import { battleMapSaveSchema } from '@/lib/schemas/maps/battle-maps';
import { mapArtDeleteSchema, mapArtSaveSchema } from '@/lib/schemas/maps/map-art';
import { deleteArt, getArt, saveArt } from '@/lib/server/battle-maps/art-service';
import { requireLibraryMap } from '@/lib/server/battle-maps/library-access';
import { withStoredBackground } from '@/lib/server/battle-maps/library-service';
import { parseBody } from '@/lib/utils/api/request/parse-body';
import { safeParseInput } from '@/lib/utils/api/request/safe-parse-input';
import { errorResponse, privateJson } from '@/lib/utils/api/response/api-response';
import { handleApiError } from '@/lib/utils/api/response/error-handler';
import { ifNoneMatch, weakEtag } from '@/lib/utils/api/response/etag';
import { gridOf } from '@/lib/utils/battle/grid';
import { composeArtSave } from '@/lib/utils/battle/map-art/compose';

type Ctx = { params: Promise<{ id: string; mapId: string }> };

const REVALIDATE = 'private, max-age=0, must-revalidate';

export async function GET(req: Request, { params }: Ctx) {
    const { id, mapId } = await params;

    const meta = await requireLibraryMap(id, mapId);

    if (meta instanceof NextResponse) return meta;

    const record = await getArt(mapId);

    const etag = weakEtag(
        mapId,
        'art',
        record.sceneVersion,
        record.bakedSceneVersion ?? 'none',
        record.bakedAt ?? 'none'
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

    const meta = await requireLibraryMap(id, mapId);

    if (meta instanceof NextResponse) return meta;

    const body = await parseBody(
        mapArtSaveSchema,
        req,
        API_ERRORS.INVALID_BODY,
        { maxBytes: BODY_LIMITS.battleMap }
    );

    if (body instanceof NextResponse) return body;

    if (gridOf(body.save.map) !== gridOf(meta.header))
        return errorResponse(API_ERRORS.BATTLE_MAP_GRID_LOCKED, 400);

    const parsed = safeParseInput(battleMapSaveSchema, composeArtSave(body));

    if (!parsed.success)
        return errorResponse(
            API_ERRORS.INVALID_BODY,
            400,
            parsed.error.issues
        );

    try {
        const save = await withStoredBackground(
            parsed.data,
            id,
            meta.header.background
        );

        return privateJson(
            await saveArt(mapId, {
                save,
                scene: body.scene,
                expectedSceneVersion: body.expectedSceneVersion,
                baked: !!body.bakedUrl,
            })
        );
    } catch (error) {
        return handleApiError(error, { action: 'battle map art save', mapId });
    }
}

export async function DELETE(req: Request, { params }: Ctx) {
    const { id, mapId } = await params;

    const meta = await requireLibraryMap(id, mapId);

    if (meta instanceof NextResponse) return meta;

    const expected = mapArtDeleteSchema.safeParse(
        Object.fromEntries(new URL(req.url).searchParams)
    );

    if (!expected.success)
        return errorResponse(API_ERRORS.INVALID_BODY, 400, expected.error.issues);

    try {
        return privateJson({ version: await deleteArt(mapId, expected.data) });
    } catch (error) {
        return handleApiError(error, {
            action: 'battle map art delete',
            mapId,
        });
    }
}
