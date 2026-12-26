import type { NextResponse } from 'next/server';

import 'server-only';
import { AI_RATE_LIMITS } from '@/lib/constants/platform/ai';
import { assertFeature, getCampaignPlan } from '@/lib/server/billing/entitlements';
import { checkRateLimit, rateLimitResponse } from '@/lib/utils/api/request/rate-limit';
import { handleApiError } from '@/lib/utils/api/response/error-handler';

/** Shared by REST and `/api/mcp`, so one token has one quota; call it once per request. Null means admitted. */
export async function refuseToken(
    { tokenId, campaignId }: { tokenId: string; campaignId: string },
    { counted = true }: { counted?: boolean } = {}
): Promise<NextResponse | null> {
    try {
        assertFeature(await getCampaignPlan(campaignId), 'mcpTokens');
    } catch (error) {
        return handleApiError(error, { action: 'api token' });
    }

    if (!counted) return null;

    const rate = await checkRateLimit({
        userId: tokenId,
        scope: 'mcp',
        ...AI_RATE_LIMITS.mcp,
        memoryFallback: true,
    });

    if (!rate.allowed) return rateLimitResponse(rate);

    const campaignRate = await checkRateLimit({
        userId: campaignId,
        scope: 'mcp-campaign',
        ...AI_RATE_LIMITS.mcpCampaign,
        memoryFallback: true,
    });

    return campaignRate.allowed ? null : rateLimitResponse(campaignRate);
}
