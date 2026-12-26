import { NextResponse } from 'next/server';

import { operationRoute } from '@/lib/server/content/content-routes';
import { CONTENT_OPERATIONS } from '@/lib/server/content/operations/operations';
import { runContentOperation } from '@/lib/server/content/operations/service';

export const POST = operationRoute(
    CONTENT_OPERATIONS['units.import'],
    async ({ actor, params, body }) =>
        NextResponse.json(
            await runContentOperation('units.import', actor, {
                ...params,
                body,
            })
        )
);
