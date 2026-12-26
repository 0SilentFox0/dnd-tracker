import { NextResponse } from 'next/server';

import { aiGuard } from '@/app/api/campaigns/[id]/ai/ai-handlers/guard';
import { guarded } from '@/lib/ai/guarded';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { AI_RATE_LIMITS } from '@/lib/constants/platform/ai';
import { getRequestLocale } from '@/lib/i18n/locale/request-locale';
import { RetellError, retellGameSession } from '@/lib/server/sessions/retell';
import { getSessionDetail } from '@/lib/server/sessions/service';
import {
    checkRateLimit,
    rateLimitResponse,
} from '@/lib/utils/api/request/rate-limit';
import { errorResponse } from '@/lib/utils/api/response/api-response';

export const retellHandler = (
    req: Request,
    campaignId: string,
    sessionId: string
) =>
    guarded(
        'retell session',
        () => aiGuard(campaignId),
        async (access) => {
            const rate = await checkRateLimit({
                userId: access.userId,
                scope: 'session-retell',
                battleId: campaignId,
                ...AI_RATE_LIMITS.summary,
                memoryFallback: true,
            });

            if (!rate.allowed) return rateLimitResponse(rate);

            try {
                await retellGameSession(
                    campaignId,
                    sessionId,
                    await getRequestLocale(),
                    req.signal
                );
            } catch (error) {
                if (error instanceof RetellError)
                    return errorResponse(error.code, error.status);

                throw error;
            }

            const detail = await getSessionDetail(campaignId, sessionId);

            return detail
                ? NextResponse.json(detail)
                : errorResponse(API_ERRORS.WORLD_SESSION_NOT_FOUND, 404);
        }
    );
