import { NextResponse } from 'next/server';

import { simulationRequestSchema } from '@/lib/schemas/campaign/rules-simulation';
import { buildSimPack } from '@/lib/server/campaigns/rules-simulation/pack';
import { type RouteCtx, runContent } from '@/lib/server/content/content-routes';
import { NEED } from '@/lib/utils/api/access/need';
import { parseBody } from '@/lib/utils/api/request/parse-body';
import {
    checkRateLimit,
    rateLimitResponse,
} from '@/lib/utils/api/request/rate-limit';
import { PRIVATE_NO_STORE_HEADERS } from '@/lib/utils/api/response/cache-headers';

export const POST = (req: Request, ctx: RouteCtx) =>
    runContent(
        { req, ctx, need: NEED.writeAll, action: 'simulate rules' },
        async (actor) => {
            const rate = await checkRateLimit({
                userId: actor.userId,
                scope: 'rules-simulation',
                battleId: actor.campaignId,
                limit: 10,
                windowSeconds: 60,
            });

            if (!rate.allowed) return rateLimitResponse(rate);

            const body = await parseBody(simulationRequestSchema, req);

            if (body instanceof NextResponse) return body;

            return NextResponse.json(await buildSimPack(actor, body), {
                headers: PRIVATE_NO_STORE_HEADERS,
            });
        }
    );
