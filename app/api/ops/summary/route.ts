import { NextResponse } from 'next/server';

import { buildSummary } from '@/lib/server/ops/summary';
import { requirePlatformAdmin } from '@/lib/utils/api/access/require-platform-admin';
import { privateJson } from '@/lib/utils/api/response/api-response';
import { handleApiError } from '@/lib/utils/api/response/error-handler';

export const dynamic = 'force-dynamic';

export async function GET() {
    const auth = await requirePlatformAdmin();

    if (auth instanceof NextResponse) return auth;

    try {
        return privateJson(await buildSummary());
    } catch (error) {
        return handleApiError(error, { action: 'read ops summary' });
    }
}
