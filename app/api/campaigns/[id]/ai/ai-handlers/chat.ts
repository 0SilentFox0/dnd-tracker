import { NextResponse } from 'next/server';

import { aiGuard } from './guard';

import { recoveredState } from '@/lib/ai/chat/recovered-state';
import { runChat } from '@/lib/ai/chat/run-chat';
import { guarded } from '@/lib/ai/guarded';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { AI_BODY_LIMITS, AI_RATE_LIMITS } from '@/lib/constants/platform/ai';
import { getRequestLocale } from '@/lib/i18n/locale/request-locale';
import {
    assistantRequestIdSchema,
    chatRequestSchema,
} from '@/lib/schemas/ai/ai';
import { chatCaller } from '@/lib/server/assistant/caller';
import { cancelAssistantRun } from '@/lib/server/assistant/execution/runs';
import { ContentError } from '@/lib/server/content/errors';
import { requireNonDemoDM } from '@/lib/utils/api/access/require-non-demo-dm';
import { parseBody } from '@/lib/utils/api/request/parse-body';
import {
    checkRateLimit,
    rateLimitResponse,
} from '@/lib/utils/api/request/rate-limit';
import { errorResponse } from '@/lib/utils/api/response/api-response';
import { PRIVATE_NO_STORE_HEADERS } from '@/lib/utils/api/response/cache-headers';

export const chatHandler = (
    req: Request,
    campaignId: string,
    threadId: string
) =>
    guarded(
        'ai chat',
        () => aiGuard(campaignId),
        async (access) => {
            const rate = await checkRateLimit({
                userId: access.userId,
                scope: 'assistant-chat',
                battleId: campaignId,
                ...AI_RATE_LIMITS.chat,
                memoryFallback: true,
            });

            if (!rate.allowed) return rateLimitResponse(rate);

            const body = await parseBody(chatRequestSchema, req, undefined, {
                maxBytes: AI_BODY_LIMITS.chat,
            });

            if (body instanceof NextResponse) return body;

            return runChat({
                campaignId,
                userId: access.userId,
                threadId,
                requestId: body.requestId,
                text: body.text,
                focus: body.focus,
                sessionContext: body.sessionContext,
                abortSignal: req.signal,
            });
        }
    );
export const recoverChatHandler = (
    campaignId: string,
    threadId: string,
    requestId?: string,
    statusOnly = false
) =>
    guarded(
        'recover ai chat',
        () => requireNonDemoDM(campaignId),
        async (access) =>
            runResponse(async () => {
                const caller = chatCaller(
                    campaignId,
                    access.userId,
                    threadId,
                    await getRequestLocale()
                );

                return NextResponse.json(
                    await recoveredState(
                        caller,
                        threadId,
                        requestId,
                        undefined,
                        { statusOnly }
                    )
                );
            })
    );
export const cancelChatHandler = (
    req: Request,
    campaignId: string,
    threadId: string
) =>
    guarded(
        'cancel ai chat',
        () => requireNonDemoDM(campaignId),
        async (access) =>
            runResponse(async () => {
                const id = assistantRequestIdSchema.safeParse(
                    new URL(req.url).searchParams.get('requestId')
                );

                if (!id.success)
                    return errorResponse(API_ERRORS.INVALID_REQUEST_ID, 400);

                const caller = chatCaller(
                    campaignId,
                    access.userId,
                    threadId,
                    await getRequestLocale()
                );

                return NextResponse.json(
                    await recoveredState(
                        caller,
                        threadId,
                        id.data,
                        await cancelAssistantRun(caller, id.data)
                    )
                );
            })
    );

async function runResponse(run: () => Promise<Response>): Promise<Response> {
    try {
        const response = await run();

        response.headers.set(
            'cache-control',
            PRIVATE_NO_STORE_HEADERS['Cache-Control']
        );

        return response;
    } catch (error) {
        if (error instanceof ContentError) {
            const response = errorResponse(
                error.message,
                error.status,
                undefined,
                error.params
            );

            response.headers.set(
                'cache-control',
                PRIVATE_NO_STORE_HEADERS['Cache-Control']
            );

            return response;
        }

        throw error;
    }
}
