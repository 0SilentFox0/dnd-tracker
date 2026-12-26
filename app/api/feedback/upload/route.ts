import { NextResponse } from 'next/server';

import { getAuthUserOptional } from '@/lib/auth';
import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    feedbackUploadSchema,
    isFeedbackImageType,
} from '@/lib/schemas/account/feedback';
import { createFeedbackUploadTicket } from '@/lib/server/feedback/storage';
import { parseBody } from '@/lib/utils/api/request/parse-body';
import { limitUploadTicket } from '@/lib/utils/api/request/upload-limit';
import {
    errorResponse,
    privateJson,
} from '@/lib/utils/api/response/api-response';
import { handleApiError } from '@/lib/utils/api/response/error-handler';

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
