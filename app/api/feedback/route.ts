import { NextResponse } from 'next/server';

import { getAuthUserOptional } from '@/lib/auth';
import { feedbackSubmitSchema } from '@/lib/schemas/feedback';
import { submitFeedback } from '@/lib/server/feedback/service';
import { verifyFeedbackAttachments } from '@/lib/server/feedback/storage';
import { errorResponse, privateJson } from '@/lib/utils/api/api-response';
import { parseBody } from '@/lib/utils/api/parse-body';
import { checkRateLimit, rateLimitResponse } from '@/lib/utils/api/rate-limit';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
    const user = await getAuthUserOptional();

    if (!user) return errorResponse('UNAUTHORIZED', 401);

    const rate = await checkRateLimit({
        userId: user.id,
        scope: 'feedback-submit',
        limit: 5,
        windowSeconds: 60 * 60,
        memoryFallback: true,
    });

    if (!rate.allowed) return rateLimitResponse(rate);

    const body = await parseBody(feedbackSubmitSchema, request);

    if (body instanceof NextResponse) return body;

    if (!(await verifyFeedbackAttachments(user.id, body.attachments)))
        return errorResponse('INVALID_FEEDBACK_ATTACHMENT', 400);

    try {
        const feedback = await submitFeedback(user.id, body.message, body.attachments);

        return privateJson(feedback, 201);
    } catch {
        return errorResponse('INTERNAL', 500);
    }
}
