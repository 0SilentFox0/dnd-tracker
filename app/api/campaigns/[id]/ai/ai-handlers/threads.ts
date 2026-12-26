import { NextResponse } from 'next/server';

import { aiGuard } from './guard';

import { compactToolOutputs } from '@/lib/ai/chat/compact';
import { guarded } from '@/lib/ai/guarded';
import {
    createThread,
    deleteThread,
    listThreads,
    loadMessages,
    loadThread,
    patchThread,
    resolveDefaultModel,
} from '@/lib/ai/threads';
import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    AI_BODY_LIMITS,
    AI_LIMITS,
    isKnownModel,
} from '@/lib/constants/platform/ai';
import { createThreadSchema, patchThreadSchema } from '@/lib/schemas/ai/ai';
import { scenarioPageInCampaign } from '@/lib/server/scenario/loaders';
import { parseBody } from '@/lib/utils/api/request/parse-body';
import { errorResponse } from '@/lib/utils/api/response/api-response';

export const listThreadsHandler = (req: Request, campaignId: string) =>
    guarded(
        'list ai threads',
        () => aiGuard(campaignId),
        async (access) => {
            const pageId =
                new URL(req.url).searchParams.get('pageId') ?? undefined;

            return NextResponse.json(
                await listThreads(campaignId, access.userId, pageId)
            );
        }
    );

export const createThreadHandler = (req: Request, campaignId: string) =>
    guarded(
        'create ai thread',
        () => aiGuard(campaignId),
        async (access) => {
            const body = await parseBody(createThreadSchema, req, undefined, {
                maxBytes: AI_BODY_LIMITS.small,
            });

            if (body instanceof NextResponse) return body;

            if (body.model && !isKnownModel(body.provider, body.model))
                return errorResponse(API_ERRORS.AI_MODEL_UNKNOWN, 400);

            if (
                body.scenarioPageId &&
                !(await scenarioPageInCampaign(campaignId, body.scenarioPageId))
            ) {
                return errorResponse(API_ERRORS.SCENARIO_NOT_FOUND, 404);
            }

            return NextResponse.json(
                await createThread(campaignId, access.userId, body),
                { status: 201 }
            );
        }
    );

export const patchThreadHandler = (
    req: Request,
    campaignId: string,
    threadId: string
) =>
    guarded(
        'patch ai thread',
        () => aiGuard(campaignId),
        async (access) => {
            const body = await parseBody(patchThreadSchema, req, undefined, {
                maxBytes: AI_BODY_LIMITS.small,
            });

            if (body instanceof NextResponse) return body;

            const current = await loadThread(
                campaignId,
                access.userId,
                threadId
            );

            if (!current)
                return errorResponse(API_ERRORS.AI_THREAD_NOT_FOUND, 404);

            const provider = body.provider ?? current.provider;

            const model =
                body.model ??
                (provider === current.provider
                    ? current.model
                    : await resolveDefaultModel(
                          access.userId,
                          provider,
                          current.mode
                      ));

            if (!isKnownModel(provider, model))
                return errorResponse(API_ERRORS.AI_MODEL_UNKNOWN, 400);

            return NextResponse.json(
                await patchThread(campaignId, access.userId, threadId, {
                    ...body,
                    provider,
                    model,
                })
            );
        }
    );

export const deleteThreadHandler = (campaignId: string, threadId: string) =>
    guarded(
        'delete ai thread',
        () => aiGuard(campaignId),
        async (access) =>
            (await deleteThread(campaignId, access.userId, threadId))
                ? NextResponse.json({ ok: true })
                : errorResponse(API_ERRORS.AI_THREAD_NOT_FOUND, 404)
    );

export const listMessagesHandler = (campaignId: string, threadId: string) =>
    guarded(
        'list ai messages',
        () => aiGuard(campaignId),
        async (access) => {
            const thread = await loadThread(
                campaignId,
                access.userId,
                threadId
            );

            if (!thread)
                return errorResponse(API_ERRORS.AI_THREAD_NOT_FOUND, 404);

            return NextResponse.json({
                thread,
                messages: compactToolOutputs(
                    await loadMessages(threadId, AI_LIMITS.historyMessages * 2),
                    { minChars: AI_LIMITS.slimOutputChars }
                ),
            });
        }
    );
