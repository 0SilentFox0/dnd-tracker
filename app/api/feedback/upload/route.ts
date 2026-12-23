import { NextResponse } from 'next/server';

import { getAuthUserOptional } from '@/lib/auth';
import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    feedbackUploadSchema,
    isFeedbackImageType,
} from '@/lib/schemas/feedback';
import { createFeedbackUploadTicket } from '@/lib/server/feedback/storage';
import { errorResponse, privateJson } from '@/lib/utils/api/api-response';
import { handleApiError } from '@/lib/utils/api/error-handler';
import { parseBody } from '@/lib/utils/api/parse-body';
import { limitUploadTicket } from '@/lib/utils/api/upload-limit';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
    const user = await getAuthUserOptional();

    if (!user) return errorResponse(API_ERRORS.UNAUTHORIZED, 401);

    const blocked = await limitUploadTicket(user.id, 'feedback-image-upload');

    if (blocked) return blocked;

    const body = await parseBody(feedbackUploadSchema, request);

    if (body instanceof NextResponse) return body;

    if (!isFeedbackImageType(body.contentType))
        return errorResponse(API_ERRORS.FEEDBACK_IMAGE_INVALID, 400);

    try {
        return privateJson(
            await createFeedbackUploadTicket(user.id, body.contentType)
        );
    } catch (error) {
        return handleApiError(error, {
            action: 'create feedback upload ticket',
        });
    }
}
