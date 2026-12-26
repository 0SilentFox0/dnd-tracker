import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { adminOverviewQuerySchema } from '@/lib/schemas/account/admin';
import { buildOverview } from '@/lib/server/admin/overview';
import { requirePlatformAdmin } from '@/lib/utils/api/access/require-platform-admin';
import {
    errorResponse,
    privateJson,
} from '@/lib/utils/api/response/api-response';
import { handleApiError } from '@/lib/utils/api/response/error-handler';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    const auth = await requirePlatformAdmin();

    if (auth instanceof NextResponse) return auth;

    const parsed = adminOverviewQuerySchema.safeParse({
        range: new URL(request.url).searchParams.get('range') ?? undefined,
    });

    if (!parsed.success) {
        return errorResponse(
            API_ERRORS.INVALID_QUERY,
            400,
            parsed.error.issues
        );
    }

    try {
        return privateJson(await buildOverview(parsed.data.range));
    } catch (error) {
        return handleApiError(error, { action: 'build admin overview' });
    }
}
