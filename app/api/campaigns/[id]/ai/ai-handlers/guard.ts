import { isAiConfigured } from '@/lib/ai/crypto';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { requireDM } from '@/lib/utils/api/api-auth';
import { errorResponse } from '@/lib/utils/api/api-response';

export async function aiGuard(campaignId: string) {
    if (!isAiConfigured())
        return errorResponse(API_ERRORS.AI_NOT_CONFIGURED, 503);

    return requireDM(campaignId);
}
