import { NextResponse } from 'next/server';

import { listFeedback } from '@/lib/server/feedback/service';
import { privateJson } from '@/lib/utils/api/api-response';
import { handleApiError } from '@/lib/utils/api/error-handler';
import { requirePlatformAdmin } from '@/lib/utils/api/require-platform-admin';

export const dynamic = 'force-dynamic';

export async function GET() {
    const auth = await requirePlatformAdmin();

    if (auth instanceof NextResponse) return auth;

    try {
        const rows = await listFeedback();

        return privateJson(rows.map(({ attachments, ...row }) => ({
            ...row,
            attachmentCount: attachments.length,
        })));
    } catch (error) {
        return handleApiError(error, { action: 'list admin feedback' });
    }
}
