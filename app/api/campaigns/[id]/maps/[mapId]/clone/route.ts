import { NextResponse } from 'next/server';

import '@/lib/server/systems/registry';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { MAP_LIMITS } from '@/lib/constants/battle/map-limits';
import { battleMapCloneSchema } from '@/lib/schemas/maps/battle-maps';
import {
    cloneMap,
    getMap,
    getMapMeta,
} from '@/lib/server/battle-maps/library-service';
import { loadOwned } from '@/lib/utils/api/access/load-owned';
import { requireDM } from '@/lib/utils/api/api-auth';
import { parseBody } from '@/lib/utils/api/request/parse-body';
import {
    checkRateLimit,
    rateLimitResponse,
} from '@/lib/utils/api/request/rate-limit';
import {
    errorResponse,
    privateJson,
} from '@/lib/utils/api/response/api-response';
import { handleApiError } from '@/lib/utils/api/response/error-handler';

type Ctx = { params: Promise<{ id: string; mapId: string }> };

export async function POST(req: Request, { params }: Ctx) {
    const { id, mapId } = await params;

    const access = await requireDM(id);

    if (access instanceof NextResponse) return access;

    const rate = await checkRateLimit({
        userId: access.userId,
        scope: 'map-create',
        battleId: id,
        ...MAP_LIMITS.createRate,
        memoryFallback: true,
    });

    if (!rate.allowed) return rateLimitResponse(rate);

    const meta = await loadOwned(getMapMeta(mapId), id);

    if (meta instanceof NextResponse) return meta;

    const source = await getMap(mapId);

    if (!source) return errorResponse(API_ERRORS.NOT_FOUND, 404);

    const body = await parseBody(battleMapCloneSchema, req);

    if (body instanceof NextResponse) return body;

    try {
        return privateJson(await cloneMap(source, body.name), 201);
    } catch (error) {
        return handleApiError(error, { action: 'battle map clone', mapId });
    }
}
