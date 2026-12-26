import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { CampaignKind, isDemoCopy } from '@/lib/constants/campaign/campaigns';
import { CALL_TOKEN_RATE_LIMIT } from '@/lib/constants/media/call';
import { prisma } from '@/lib/db';
import {
    assertFeature,
    getCampaignPlan,
} from '@/lib/server/billing/entitlements';
import {
    createCallToken,
    ensureCallRoom,
    isCallConfigured,
} from '@/lib/server/call/livekit';
import { getActiveSession } from '@/lib/server/sessions/service';
import { withAccess } from '@/lib/utils/api/access/as-dm';
import {
    checkRateLimit,
    rateLimitResponse,
} from '@/lib/utils/api/request/rate-limit';
import { errorResponse } from '@/lib/utils/api/response/api-response';
import { hasFeature } from '@/lib/utils/billing/plan';
import type { CallToken } from '@/types/media/call';

export function callTokenHandler(campaignId: string) {
    return withAccess(campaignId, 'issue call token', async (access) => {
        if (isDemoCopy(access.campaign))
            return errorResponse(API_ERRORS.DEMO_FEATURE_DISABLED, 403);

        const rate = await checkRateLimit({
            userId: access.userId,
            scope: 'call-token',
            battleId: campaignId,
            ...CALL_TOKEN_RATE_LIMIT,
        });

        if (!rate.allowed) return rateLimitResponse(rate);

        if (
            access.campaign.kind !== CampaignKind.CAMPAIGN ||
            !isCallConfigured()
        )
            return errorResponse(API_ERRORS.CALL_NOT_CONFIGURED, 503);

        const session = await getActiveSession(campaignId);

        if (!session) return errorResponse(API_ERRORS.SESSION_NOT_ACTIVE, 409);

        const plan = await getCampaignPlan(campaignId);

        assertFeature(plan, 'callVoice');

        const video = hasFeature(plan, 'callVideo');

        const user = await prisma.user.findUnique({
            where: { id: access.userId },
            select: { displayName: true },
        });

        if (!(await ensureCallRoom(session.id)))
            return errorResponse(API_ERRORS.CALL_NOT_CONFIGURED, 503);

        const { token, url } = await createCallToken({
            sessionId: session.id,
            userId: access.userId,
            name: user?.displayName ?? '',
            isDM: access.isDM,
            video,
        });

        const body: CallToken = {
            token,
            url,
            video,
            sessionId: session.id,
        };

        return NextResponse.json(body);
    });
}
