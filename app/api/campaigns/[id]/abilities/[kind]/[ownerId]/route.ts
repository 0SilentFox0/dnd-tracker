import { NextResponse } from 'next/server';

import { operationRoute } from '@/lib/server/content/content-routes';
import { CONTENT_OPERATIONS } from '@/lib/server/content/operations/operations';
import { runContentOperation } from '@/lib/server/content/operations/service';

export const GET = operationRoute(
    CONTENT_OPERATIONS['abilities.get'],
    async ({ actor, params, body }) =>
        NextResponse.json(
            await runContentOperation('abilities.get', actor, {
                ...params,
                body,
            })
        )
);
