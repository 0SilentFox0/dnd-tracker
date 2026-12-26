import { NextResponse } from 'next/server';

import '@/lib/server/systems/registry';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { BODY_LIMITS } from '@/lib/constants/platform/body-limits';
import { battleMapSaveSchema } from '@/lib/schemas/maps/battle-maps';
import {
    deleteMap,
    getMap,
    getMapMeta,
    saveMap,
    withStoredBackground,
} from '@/lib/server/battle-maps/library-service';
import { resolveMapReadVersion } from '@/lib/server/battle-maps/player-access';
import { isMapFogged } from '@/lib/server/battle-maps/player-tiles';
import { loadOwned } from '@/lib/utils/api/access/load-owned';
import { requireCampaignAccess, requireDM } from '@/lib/utils/api/api-auth';
import { parseBody } from '@/lib/utils/api/request/parse-body';
import {
    errorResponse,
    privateJson,
} from '@/lib/utils/api/response/api-response';
import { handleApiError } from '@/lib/utils/api/response/error-handler';
import { ifNoneMatch, weakEtag } from '@/lib/utils/api/response/etag';
import { gridOf } from '@/lib/utils/battle/grid';

type Ctx = { params: Promise<{ id: string; mapId: string }> };

const IMMUTABLE = 'private, max-age=31536000, immutable';

const REVALIDATE = 'private, max-age=0, must-revalidate';

export async function GET(req: Request, { params }: Ctx) {
    const { id, mapId } = await params;

    const access = await requireCampaignAccess(id);

    if (access instanceof NextResponse) return access;

    const raw = new URL(req.url).searchParams.get('version');

    const requested = raw === null ? undefined : Number(raw);

    if (
        requested !== undefined &&
        !(Number.isInteger(requested) && requested >= 1)
    )
        return errorResponse(API_ERRORS.INVALID_BODY, 400);

    const meta = await loadOwned(getMapMeta(mapId), id);

    if (meta instanceof NextResponse) return meta;

    const resolved = await resolveMapReadVersion(
        id,
        mapId,
        access.isDM,
        requested,
        meta.version
    );

    if (resolved instanceof NextResponse) return resolved;

    const { version, battleIds } = resolved;

    if (!access.isDM && (await isMapFogged(battleIds)))
        return errorResponse(API_ERRORS.FORBIDDEN, 403);

    if (version === undefined) {
        const notModified = ifNoneMatch(req, weakEtag(mapId, meta.version));

        if (notModified) {
            notModified.headers.set('Cache-Control', REVALIDATE);

            return notModified;
        }
    }

    const map = await getMap(mapId, version);

    if (!map) return errorResponse(API_ERRORS.NOT_FOUND, 404);

    const etag = weakEtag(map.id, map.version);

    const { campaignId: _campaignId, map: header, ...open } = map;

    // The header holds what the fog hides (hazards, start zones); a player gets the redacted one with the scene
    return NextResponse.json(access.isDM ? { ...open, map: header } : open, {
        headers: {
            ETag: etag,
            'Cache-Control': version === undefined ? REVALIDATE : IMMUTABLE,
        },
    });
}

export async function PUT(req: Request, { params }: Ctx) {
    const { id, mapId } = await params;

    const access = await requireDM(id);

    if (access instanceof NextResponse) return access;

    const existing = await loadOwned(getMapMeta(mapId), id);

    if (existing instanceof NextResponse) return existing;

    const body = await parseBody(battleMapSaveSchema, req, undefined, {
        maxBytes: BODY_LIMITS.battleMap,
    });

    if (body instanceof NextResponse) return body;

    if (gridOf(body.map) !== gridOf(existing.header))
        return errorResponse(API_ERRORS.BATTLE_MAP_GRID_LOCKED, 400);

    try {
        const input = await withStoredBackground(
            body,
            id,
            existing.header.background
        );

        return privateJson(await saveMap(mapId, input));
    } catch (error) {
        return handleApiError(error, { action: 'battle map save', mapId });
    }
}

export async function DELETE(_req: Request, { params }: Ctx) {
    const { id, mapId } = await params;

    const access = await requireDM(id);

    if (access instanceof NextResponse) return access;

    const existing = await loadOwned(getMapMeta(mapId), id);

    if (existing instanceof NextResponse) return existing;

    try {
        if ((await deleteMap(mapId)) === 'in-use')
            return errorResponse(API_ERRORS.BATTLE_MAP_IN_USE, 409);

        return privateJson({ success: true });
    } catch (error) {
        return handleApiError(error, { action: 'battle map delete', mapId });
    }
}
