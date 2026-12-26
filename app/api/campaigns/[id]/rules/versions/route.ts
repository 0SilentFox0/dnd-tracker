import { NextResponse } from 'next/server';

import { listRulesVersions } from '@/lib/server/campaigns/rules-history/read';
import { type RouteCtx, runContent } from '@/lib/server/content/content-routes';
import { NEED } from '@/lib/utils/api/access/need';
import { PRIVATE_NO_STORE_HEADERS } from '@/lib/utils/api/response/cache-headers';

export const GET = (req: Request, ctx: RouteCtx) =>
    runContent(
        { req, ctx, need: NEED.readSession, action: 'list rules versions' },
        async (actor) =>
            NextResponse.json(await listRulesVersions(actor), {
                headers: PRIVATE_NO_STORE_HEADERS,
            })
    );
