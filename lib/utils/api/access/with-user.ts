import { NextResponse } from 'next/server';
import type { z } from 'zod';

import { requireAuth } from '@/lib/utils/api/api-auth';
import { parseBody } from '@/lib/utils/api/request/parse-body';
import { handleApiError } from '@/lib/utils/api/response/error-handler';

export async function withUser<R extends Response>(
    action: string,
    run: (userId: string) => Promise<R>
) {
    try {
        const auth = await requireAuth();

        if (auth instanceof NextResponse) return auth;

        return await run(auth.userId);
    } catch (error) {
        return handleApiError(error, { action });
    }
}

export const withBody = <T, R extends Response>(
    action: string,
    req: Request,
    schema: z.ZodType<T>,
    run: (userId: string, body: T) => Promise<R>
) =>
    withUser(action, async (userId) => {
        const body = await parseBody(schema, req);

        return body instanceof NextResponse ? body : run(userId, body);
    });
