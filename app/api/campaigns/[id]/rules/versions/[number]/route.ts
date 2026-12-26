import { NextResponse } from 'next/server';

import { readRulesVersion } from '@/lib/server/campaigns/rules-history/read';
import { type RouteCtx, runContent } from '@/lib/server/content/content-routes';
import { NEED } from '@/lib/utils/api/access/need';
import { PRIVATE_NO_STORE_HEADERS } from '@/lib/utils/api/response/cache-headers';

export const GET = (req: Request, ctx: RouteCtx) =>
    runContent(
        { req, ctx, need: NEED.readSession, action: 'preview a rules version' },
        async (actor, params) =>
            NextResponse.json(await readRulesVersion(actor, params.number), {
                headers: PRIVATE_NO_STORE_HEADERS,
            })
    );
