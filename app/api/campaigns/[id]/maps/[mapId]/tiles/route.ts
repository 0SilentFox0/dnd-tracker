import { NextResponse } from 'next/server';

import '@/lib/server/systems/registry';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { battleMapTilePatchSchema } from '@/lib/schemas/maps/battle-maps';
import { requireLibraryMap } from '@/lib/server/battle-maps/library-access';
import { getMapMeta } from '@/lib/server/battle-maps/library-service';
import { resolveMapReadVersion } from '@/lib/server/battle-maps/player-access';
import { getPlayerTiles } from '@/lib/server/battle-maps/player-tiles';
import {
    getTileChunks,
    patchTileChunks,
} from '@/lib/server/battle-maps/tiles-service';
import { loadOwned } from '@/lib/utils/api/access/load-owned';
import { requireCampaignAccess } from '@/lib/utils/api/api-auth';
import { parseBody } from '@/lib/utils/api/request/parse-body';
import {
    errorResponse,
    privateJson,
} from '@/lib/utils/api/response/api-response';
import { handleApiError } from '@/lib/utils/api/response/error-handler';
import { gridOf } from '@/lib/utils/battle/grid';

type Ctx = { params: Promise<{ id: string; mapId: string }> };

const MAX_PATCH_BODY_BYTES = 512 * 1024;

export async function GET(req: Request, { params }: Ctx) {
    const { id, mapId } = await params;

    const access = await requireCampaignAccess(id);

    if (access instanceof NextResponse) return access;

    const meta = await loadOwned(getMapMeta(mapId), id);

    if (meta instanceof NextResponse) return meta;

    const rawVersion = new URL(req.url).searchParams.get('version');

    const requested = rawVersion === null ? undefined : Number(rawVersion);

    if (
        requested !== undefined &&
        !(Number.isInteger(requested) && requested >= 1)
    )
        return errorResponse(API_ERRORS.INVALID_BODY, 400);

    const resolved = await resolveMapReadVersion(
        id,
        mapId,
        access.isDM,
        requested,
        meta.version
    );

    if (resolved instanceof NextResponse) return resolved;

    const version = resolved.version ?? meta.version;

    if (!access.isDM) {
        const tiles = await getPlayerTiles(mapId, version, resolved.battleIds);

        return tiles
            ? privateJson(tiles)
            : errorResponse(API_ERRORS.NOT_FOUND, 404);
    }

    const chunks = await getTileChunks(mapId, version);

    if (!chunks) return errorResponse(API_ERRORS.NOT_FOUND, 404);

    return privateJson({ version, chunks });
}

export async function PUT(req: Request, { params }: Ctx) {
    const { id, mapId } = await params;

    const meta = await requireLibraryMap(id, mapId);

    if (meta instanceof NextResponse) return meta;

    if (gridOf(meta.header) === 'hex')
        return errorResponse(API_ERRORS.BATTLE_MAP_HEX_SQUARE_ONLY, 400);

    const body = await parseBody(
        battleMapTilePatchSchema,
        req,
        API_ERRORS.INVALID_BODY,
        { maxBytes: MAX_PATCH_BODY_BYTES }
    );

    if (body instanceof NextResponse) return body;

    try {
        const version = await patchTileChunks(
            mapId,
            body.expectedVersion,
            body.patches,
            body.saveId
        );

        return privateJson({ version });
    } catch (error) {
        return handleApiError(error, {
            action: 'battle map tile patch',
            mapId,
        });
    }
}
