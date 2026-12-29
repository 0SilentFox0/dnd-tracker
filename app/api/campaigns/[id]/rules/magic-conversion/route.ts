import { NextResponse } from 'next/server';

import { previewConversion } from '@/lib/server/campaigns/rules-history/convert/prepare';
import { type RouteCtx, runContent } from '@/lib/server/content/content-routes';
import { NEED } from '@/lib/utils/api/access/need';
import { parseBody } from '@/lib/utils/api/request/parse-body';
import { PRIVATE_NO_STORE_HEADERS } from '@/lib/utils/api/response/cache-headers';
import { RulesetPatchSchema } from '@/lib/utils/rules/schema';

export const POST = (req: Request, ctx: RouteCtx) =>
    runContent(
        { req, ctx, need: NEED.writeAll, action: 'preview magic conversion' },
        async (actor) => {
            const patch = await parseBody(RulesetPatchSchema, req);

            if (patch instanceof NextResponse) return patch;

            return NextResponse.json(
                { conversion: await previewConversion(actor, patch) },
                { headers: PRIVATE_NO_STORE_HEADERS }
            );
        }
    );
