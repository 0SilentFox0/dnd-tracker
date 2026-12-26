import { NextResponse } from 'next/server';

import { guarded } from '@/lib/ai/guarded';
import {
    createApiToken,
    listApiTokens,
    revokeApiToken,
    rotateApiToken,
} from '@/lib/ai/mcp/api-tokens';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { CampaignKind } from '@/lib/constants/campaign/campaigns';
import { createApiTokenSchema } from '@/lib/schemas/ai/ai';
import { assertFeature, getCampaignPlan } from '@/lib/server/billing/entitlements';
import { requireLiveNonDemoDM } from '@/lib/utils/api/access/require-live-dm';
import { requireDM } from '@/lib/utils/api/api-auth';
import { parseBody } from '@/lib/utils/api/request/parse-body';
import { errorResponse } from '@/lib/utils/api/response/api-response';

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
