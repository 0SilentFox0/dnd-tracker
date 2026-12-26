import { NextResponse } from 'next/server';

import { aiGuard } from './guard';

import { guarded } from '@/lib/ai/guarded';
import { discardGeneratedImage } from '@/lib/ai/images/generated-images';
import { AiImageError, generateSlideImage } from '@/lib/ai/images/images';
import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    AI_BODY_LIMITS,
    AI_RATE_LIMITS,
    isKnownImageModel,
} from '@/lib/constants/platform/ai';
import {
    discardGeneratedImageSchema,
    generateSlideImageSchema,
} from '@/lib/schemas/ai/ai';
import { assertFeature, getCampaignPlan } from '@/lib/server/billing/entitlements';
import { requireNonDemoDM } from '@/lib/utils/api/access/require-non-demo-dm';
import { parseBody } from '@/lib/utils/api/request/parse-body';
import { checkRateLimit, rateLimitResponse } from '@/lib/utils/api/request/rate-limit';
import { errorResponse } from '@/lib/utils/api/response/api-response';

export const generateSlideImageHandler = (req: Request, campaignId: string) =>
    guarded(
        'generate slide image',
        () => aiGuard(campaignId),
        async (access) => {
            assertFeature(await getCampaignPlan(campaignId), 'aiImages');

            const body = await parseBody(
                generateSlideImageSchema,
                req,
                undefined,
                { maxBytes: AI_BODY_LIMITS.slideImage }
            );

            if (body instanceof NextResponse) return body;

            if (!isKnownImageModel(body.provider, body.model))
                return errorResponse(API_ERRORS.AI_MODEL_UNKNOWN, 400);

            const rate = await checkRateLimit({
                userId: access.userId,
                scope: 'ai-slide-image',
                battleId: campaignId,
                ...AI_RATE_LIMITS.slideImage,
                memoryFallback: true,
            });

            if (!rate.allowed) return rateLimitResponse(rate);

            try {
                return NextResponse.json(
                    await generateSlideImage({
                        ...body,
                        campaignId,
                        userId: access.userId,
                    })
                );
            } catch (error) {
                if (error instanceof AiImageError)
                    return errorResponse(error.message, error.status);

                throw error;
            }
        }
    );

export const discardGeneratedImageHandler = (
    req: Request,
    campaignId: string
) =>
    guarded(
        'discard generated image',
        () => requireNonDemoDM(campaignId),
        async () => {
            const body = await parseBody(discardGeneratedImageSchema, req);

            if (body instanceof NextResponse) return body;

            const outcome = await discardGeneratedImage(campaignId, body.url);

            return outcome === 'foreign'
                ? errorResponse(API_ERRORS.AI_IMAGE_NOT_OWNED, 400)
                : NextResponse.json({ removed: outcome === 'removed' });
        }
    );
