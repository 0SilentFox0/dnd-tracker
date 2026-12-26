import { NextResponse } from 'next/server';

import { listFeedback } from '@/lib/server/feedback/service';
import { requirePlatformAdmin } from '@/lib/utils/api/access/require-platform-admin';
import { privateJson } from '@/lib/utils/api/response/api-response';
import { handleApiError } from '@/lib/utils/api/response/error-handler';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    const auth = await requirePlatformAdmin();

    if (auth instanceof NextResponse) return auth;

    const cursor = new URL(request.url).searchParams.get('cursor') ?? undefined;

    try {
        const { items, next } = await listFeedback(cursor);

        return privateJson({
            items: items.map(({ attachments, ...row }) => ({
                ...row,
                attachmentCount: attachments.length,
            })),
            next,
        });
    } catch (error) {
        return handleApiError(error, { action: 'list admin feedback' });
    }
}
