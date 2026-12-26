import { NextResponse } from 'next/server';

import { chatCaller } from './caller';

import 'server-only';
import { API_ERRORS, type ErrorParams } from '@/lib/constants/api-errors';
import { AI_BODY_LIMITS } from '@/lib/constants/platform/ai';
import { prisma } from '@/lib/db';
import { getRequestLocale } from '@/lib/i18n/locale/request-locale';
import { assistantPolicySchema } from '@/lib/schemas/ai/assistant';
import {
    confirmIntent,
    rejectIntent,
} from '@/lib/server/assistant/execution/execute';
import {
    getIntent,
    listIntents,
} from '@/lib/server/assistant/execution/intent-store';
import {
    readDeletionReceipt,
    readReceipt,
} from '@/lib/server/assistant/execution/receipts';
import { ContentError } from '@/lib/server/content/errors';
import { requireNonDemoDM } from '@/lib/utils/api/access/require-non-demo-dm';
import { isSameOriginRequest } from '@/lib/utils/api/access/same-origin';
import { requireAuth } from '@/lib/utils/api/api-auth';
import { parseBody } from '@/lib/utils/api/request/parse-body';
import {
    checkRateLimit,
    rateLimitResponse,
} from '@/lib/utils/api/request/rate-limit';
import { privateJson } from '@/lib/utils/api/response/api-response';
import { PRIVATE_NO_STORE_HEADERS } from '@/lib/utils/api/response/cache-headers';
import { apiErrorJson } from '@/lib/utils/api/response/translate-error';

type RouteMode =
    | 'list'
    | 'detail'
    | 'receipt'
    | 'confirm'
    | 'reject'
    | 'policy';
type Context = { params: Promise<{ id: string; intentId?: string }> };

const errorJson = (
    body: { error: string; code?: string; params?: ErrorParams },
    status: number
) => apiErrorJson(body, { status, headers: PRIVATE_NO_STORE_HEADERS });

const privateResponse = (response: Response) => {
    response.headers.set('cache-control', 'private, no-store');

    return response;
};

async function deletionReceiptResponse(
    campaignId: string,
    intentId: string
): Promise<Response | null> {
    const auth = await requireAuth();

    if (auth instanceof NextResponse) return privateResponse(auth);

    const rate = await checkRateLimit({
        userId: auth.userId,
        scope: 'assistant-receipt',
        battleId: campaignId,
        limit: 120,
        windowSeconds: 60,
        memoryFallback: true,
    });

    if (!rate.allowed) return privateResponse(rateLimitResponse(rate));

    try {
        return privateJson(
            await readDeletionReceipt(auth.userId, campaignId, intentId)
        );
    } catch (error) {
        if (!(error instanceof ContentError) || error.status !== 404)
            throw error;
    }

    return null;
}

async function listResponse(
    caller: ReturnType<typeof chatCaller>,
    req: Request
) {
    const url = new URL(req.url);

    const cursor = url.searchParams.get('cursor') ?? undefined;

    const limit = url.searchParams.has('limit')
        ? Number(url.searchParams.get('limit'))
        : undefined;

    return privateJson(
        await listIntents(caller, {
            cursor,
            limit,
            ...(url.searchParams.has('status') && {
                status: url.searchParams.get('status') ?? undefined,
            }),
        })
    );
}

async function updatePolicy(req: Request, campaignId: string, userId: string) {
    const body = await parseBody(assistantPolicySchema, req, undefined, {
        maxBytes: AI_BODY_LIMITS.small,
    });

    if (body instanceof NextResponse) return privateResponse(body);

    const where = { id: body.id, campaignId, userId };

    const result =
        body.target === 'thread'
            ? await prisma.aiThread.updateMany({
                  where,
                  data: { executionMode: body.executionMode },
              })
            : await prisma.apiToken.updateMany({
                  where: { ...where, revokedAt: null },
                  data: { executionMode: body.executionMode },
              });

    if (result.count !== 1) return privateJson({ code: 'NOT_FOUND' }, 404);

    return privateJson({ id: body.id, executionMode: body.executionMode });
}

export function assistantRoute(mode: RouteMode) {
    return async (req: Request, context: Context): Promise<Response> => {
        try {
            const { id: campaignId, intentId } = await context.params;

            if (
                !campaignId ||
                campaignId.length > 100 ||
                (intentId && intentId.length > 100)
            )
                return privateJson({ code: 'INVALID_INPUT' }, 400);

            const mutation =
                mode === 'confirm' || mode === 'reject' || mode === 'policy';

            // No cookie fallback or Bearer confirmation: this is the human UI boundary.
            if (req.headers.has('authorization'))
                return privateJson({ code: 'SESSION_REQUIRED' }, 403);

            if (mutation && !isSameOriginRequest(req))
                return privateJson({ code: 'FORBIDDEN' }, 403);

            const receiptRateChecked = mode === 'receipt' && !!intentId;

            if (mode === 'receipt' && intentId) {
                const early = await deletionReceiptResponse(
                    campaignId,
                    intentId
                );

                if (early) return early;
            }

            const access = await requireNonDemoDM(campaignId);

            if (access instanceof NextResponse) return privateResponse(access);

            const caller = chatCaller(
                campaignId,
                access.userId,
                null,
                await getRequestLocale()
            );

            if (!receiptRateChecked) {
                const rate = await checkRateLimit({
                    userId: access.userId,
                    scope: `assistant-${mode}`,
                    battleId: campaignId,
                    limit: mutation ? 20 : 120,
                    windowSeconds: 60,
                    memoryFallback: true,
                });

                if (!rate.allowed)
                    return privateResponse(rateLimitResponse(rate));
            }

            if (mode === 'list') return listResponse(caller, req);

            if (mode === 'policy')
                return updatePolicy(req, campaignId, access.userId);

            if (!intentId) return privateJson({ code: 'INVALID_INPUT' }, 400);

            if (mode === 'detail')
                return privateJson(await getIntent(caller, intentId));

            if (mode === 'receipt')
                return privateJson(await readReceipt(caller, intentId));

            if (mode === 'confirm')
                return privateJson(
                    await confirmIntent(caller.actor, intentId, caller.locale)
                );

            return privateJson(await rejectIntent(caller, intentId));
        } catch (error) {
            if (error instanceof ContentError)
                return errorJson(
                    {
                        code:
                            error.status === 409
                                ? 'ASSISTANT_CONFLICT'
                                : 'ASSISTANT_UNAVAILABLE',
                        error: error.message,
                        params: error.params,
                    },
                    error.status
                );

            // Do not log unknown DB/provider exceptions or return their raw payload.
            return errorJson(
                {
                    code: 'ASSISTANT_FAILED',
                    error: API_ERRORS.ASSISTANT_RUN_FAILED,
                },
                500
            );
        }
    };
}
