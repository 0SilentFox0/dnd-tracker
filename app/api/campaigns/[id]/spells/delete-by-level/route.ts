import { NextResponse } from 'next/server';

import { operationRoute } from '@/lib/server/content/content-routes';
import { CONTENT_OPERATIONS } from '@/lib/server/content/operations/operations';
import { runContentOperation } from '@/lib/server/content/operations/service';

export const DELETE = operationRoute(
    CONTENT_OPERATIONS['spells.delete-by-level'],
    async ({ actor, params, body }) =>
        NextResponse.json(
            await runContentOperation('spells.delete-by-level', actor, {
                ...params,
                body,
            })
        )
);
