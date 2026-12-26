import { NextResponse } from 'next/server';

import { aiMapRequestSchema } from '@/lib/schemas/content/import';
import {
    assertNotDemoCopy,
    isDemoCopyCampaign,
} from '@/lib/server/campaigns/demo-guard';
import { type RouteCtx, runContent } from '@/lib/server/content/content-routes';
import {
    aiMapAvailable,
    aiMapResponse,
} from '@/lib/server/content/import/ai-map';
import { importKindOf } from '@/lib/server/content/import/kind';
import { NEED } from '@/lib/utils/api/access/need';
import { parseBody } from '@/lib/utils/api/request/parse-body';

export const maxDuration = 60;

export const GET = (req: Request, ctx: RouteCtx) =>
    runContent(
        { req, ctx, need: NEED.writeAll, action: 'import ai availability' },
        async (actor, params) => {
            importKindOf(params.kind);

            if (await isDemoCopyCampaign(actor.campaignId))
                return NextResponse.json({ available: false });

            return NextResponse.json({
                available: await aiMapAvailable(actor),
            });
        }
    );

export const POST = (req: Request, ctx: RouteCtx) =>
    runContent(
        { req, ctx, need: NEED.writeAll, action: 'import ai map' },
        async (actor, params) => {
            const kind = importKindOf(params.kind);

            await assertNotDemoCopy(actor.campaignId);

            const body = await parseBody(aiMapRequestSchema, req);

            if (body instanceof NextResponse) return body;

            return aiMapResponse(actor, kind, body);
        }
    );
