import { NextResponse } from 'next/server';

import { RulesRestoreSchema } from '@/lib/schemas/rules-history';
import { restoreRulesVersion } from '@/lib/server/campaigns/rules-history/restore';
import { type RouteCtx, runContent } from '@/lib/server/content/content-routes';
import { NEED } from '@/lib/utils/api/access/need';
import { parseBody } from '@/lib/utils/api/request/parse-body';

export const POST = (req: Request, ctx: RouteCtx) =>
    runContent(
        { req, ctx, need: NEED.writeAll, action: 'restore a rules version' },
        async (actor, params) => {
            const body = await parseBody(RulesRestoreSchema, req);

            if (body instanceof NextResponse) return body;

            return NextResponse.json(
                await restoreRulesVersion(actor, params.number, body.expected)
            );
        }
    );
