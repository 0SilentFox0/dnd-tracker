import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { feedbackStatusSchema } from '@/lib/schemas/feedback';
import {
    getFeedback,
    updateFeedbackStatus,
} from '@/lib/server/feedback/service';
import { createFeedbackImageUrls } from '@/lib/server/feedback/storage';
import { errorResponse, privateJson } from '@/lib/utils/api/api-response';
import { handleApiError } from '@/lib/utils/api/error-handler';
import { parseBody } from '@/lib/utils/api/parse-body';
import { requirePlatformAdmin } from '@/lib/utils/api/require-platform-admin';

export const dynamic = 'force-dynamic';

export async function GET(
    _request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const auth = await requirePlatformAdmin();

    if (auth instanceof NextResponse) return auth;

    const { id } = await params;

    try {
        const row = await getFeedback(id);

        if (!row) return errorResponse(API_ERRORS.NOT_FOUND, 404);

        const urls = await createFeedbackImageUrls(row.attachments);

        return privateJson({
            ...row,
            attachments: row.attachments.map((_, index) => ({
                label: `[Image #${index + 1}]`,
                url: urls[index],
            })),
        });
    } catch (error) {
        return handleApiError(error, { action: 'read admin feedback' });
    }
}

export async function PATCH(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const auth = await requirePlatformAdmin();

    if (auth instanceof NextResponse) return auth;

    const body = await parseBody(feedbackStatusSchema, request);

    if (body instanceof NextResponse) return body;

    const { id } = await params;

    try {
        return privateJson(await updateFeedbackStatus(id, body.status));
    } catch (error) {
        return handleApiError(error, {
            action: 'update admin feedback status',
        });
    }
}
