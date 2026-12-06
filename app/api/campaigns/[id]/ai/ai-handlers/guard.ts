import { isAiConfigured } from '@/lib/ai/crypto';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { errorResponse } from '@/lib/utils/api/api-response';
import { requireNonDemoDM } from '@/lib/utils/api/require-non-demo-dm';

export async function aiGuard(campaignId: string) {
    if (!isAiConfigured())
        return errorResponse(API_ERRORS.AI_NOT_CONFIGURED, 503);

    return requireNonDemoDM(campaignId);
}
