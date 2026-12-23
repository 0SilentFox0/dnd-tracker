import { NextResponse } from 'next/server';

import {
    createApiToken,
    listApiTokens,
    revokeApiToken,
    rotateApiToken,
} from '@/lib/ai/api-tokens';
import { guarded } from '@/lib/ai/guarded';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { CampaignKind } from '@/lib/constants/campaigns';
import { createApiTokenSchema } from '@/lib/schemas/ai';
import { assertFeature, getCampaignPlan } from '@/lib/server/billing/entitlements';
import { requireDM } from '@/lib/utils/api/api-auth';
import { errorResponse } from '@/lib/utils/api/api-response';
import { parseBody } from '@/lib/utils/api/parse-body';
import { requireLiveNonDemoDM } from '@/lib/utils/api/require-live-dm';

export const listApiTokensHandler = (campaignId: string) =>
    guarded(
        'list api tokens',
        () => requireDM(campaignId),
        async (access) =>
            NextResponse.json(await listApiTokens(campaignId, access.userId))
    );

export const createApiTokenHandler = (req: Request, campaignId: string) =>
    guarded(
        'create api token',
        () => requireLiveNonDemoDM(campaignId),
        async (access) => {
            assertFeature(await getCampaignPlan(campaignId), 'mcpTokens');

            const body = await parseBody(createApiTokenSchema, req);

            if (body instanceof NextResponse) return body;

            if (
                access.campaign.kind === CampaignKind.TEMPLATE &&
                body.scopes.includes('ai')
            )
                return errorResponse(API_ERRORS.API_TOKEN_AI_ON_TEMPLATE, 400);

            return NextResponse.json(
                await createApiToken(campaignId, access.userId, body),
                { status: 201 }
            );
        }
    );

export const revokeApiTokenHandler = (campaignId: string, tokenId: string) =>
    guarded(
        'revoke api token',
        () => requireDM(campaignId),
        async (access) =>
            (await revokeApiToken(campaignId, access.userId, tokenId))
                ? NextResponse.json({ ok: true })
                : errorResponse(API_ERRORS.API_TOKEN_NOT_FOUND, 404)
    );

export const rotateApiTokenHandler = (campaignId: string, tokenId: string) =>
    guarded(
        'rotate api token',
        () => requireLiveNonDemoDM(campaignId),
        async (access) => {
            assertFeature(await getCampaignPlan(campaignId), 'mcpTokens');

            const rotated = await rotateApiToken(
                campaignId,
                access.userId,
                tokenId
            );

            return rotated
                ? NextResponse.json(rotated, { status: 201 })
                : errorResponse(API_ERRORS.API_TOKEN_NOT_FOUND, 404);
        }
    );
