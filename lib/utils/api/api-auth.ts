import { NextResponse } from 'next/server';

import { getSessionUserId } from '@/lib/auth';
import { API_ERRORS, type ApiErrorKey } from '@/lib/constants/api-errors';
import { CampaignRole } from '@/lib/constants/campaigns';
import { prisma } from '@/lib/db';
import { createClient } from '@/lib/supabase/server';
import { errorResponse } from '@/lib/utils/api/api-response';
import type { Ruleset } from '@/lib/utils/rules';
import { parseRules } from '@/lib/utils/rules/schema';

export interface AuthResult {
    userId: string;
}

export interface AuthUserResult extends AuthResult {
    authUser: {
        id: string;
        email?: string | null;
        user_metadata?: {
            full_name?: string;
            name?: string;
            avatar_url?: string;
            picture?: string;
        } | null;
    };
}

export interface CampaignAccessResult extends AuthResult {
    isDM: boolean;
    /** The caller's own role. Who else is in the campaign is not here: DM ids come from `loadDmIds` */
    role: string;
    campaign: {
        id: string;
        kind: string;
        maxLevel: number;
        rules: Ruleset;
        allowPlayerEdit: boolean;
        demoOwnerId?: string | null;
    };
}

const unauthorized = () => errorResponse(API_ERRORS.UNAUTHORIZED, 401);

/** Session check from the JWT claims — verified locally, no Supabase Auth round trip. */
export async function requireAuth(): Promise<AuthResult | NextResponse> {
    const userId = await getSessionUserId();

    return userId ? { userId } : unauthorized();
}

/** Fresh email / user_metadata from Supabase Auth — only where a DB user row is created. */
export async function requireAuthUser(): Promise<
    AuthUserResult | NextResponse
> {
    const supabase = await createClient();

    const {
        data: { user: authUser },
    } = await supabase.auth.getUser();

    if (!authUser) return unauthorized();

    return {
        userId: authUser.id,
        authUser: {
            id: authUser.id,
            email: authUser.email,
            user_metadata: authUser.user_metadata,
        },
    };
}

/** The one read of a campaign together with the caller's own membership; `role` is absent for a stranger */
export async function loadMembership(campaignId: string, userId: string) {
    const row = await prisma.campaign.findUnique({
        where: { id: campaignId },
        select: {
            id: true,
            kind: true,
            maxLevel: true,
            rules: true,
            allowPlayerEdit: true,
            demoOwnerId: true,
            members: {
                where: { userId },
                select: { userId: true, role: true },
            },
        },
    });

    if (!row) return null;

    const { members, ...campaign } = row;

    return { campaign, role: members[0]?.role };
}

/** Rules are parsed only for a caller who is let in */
export const accessCampaign = ({
    rules,
    ...campaign
}: NonNullable<
    Awaited<ReturnType<typeof loadMembership>>
>['campaign']): CampaignAccessResult['campaign'] => ({
    ...campaign,
    rules: parseRules(rules),
});

export async function membershipAccess(
    campaignId: string,
    userId: string,
    { dmOnly, denied }: { dmOnly: boolean; denied: ApiErrorKey }
): Promise<CampaignAccessResult | NextResponse> {
    const found = await loadMembership(campaignId, userId);

    if (!found) return errorResponse(API_ERRORS.CAMPAIGN_NOT_FOUND, 404);

    const { role, campaign } = found;

    const isDM = role === CampaignRole.DM;

    if (!role || (dmOnly && !isDM)) return errorResponse(denied, 403);

    return { userId, isDM, role, campaign: accessCampaign(campaign) };
}

export async function requireCampaignAccess(
    campaignId: string,
    requireDM: boolean = false
): Promise<CampaignAccessResult | NextResponse> {
    const authResult = await requireAuth();

    if (authResult instanceof NextResponse) {
        return authResult;
    }

    return membershipAccess(campaignId, authResult.userId, {
        dmOnly: requireDM,
        denied: API_ERRORS.FORBIDDEN,
    });
}

export async function requireDM(
    campaignId: string
): Promise<CampaignAccessResult | NextResponse> {
    return requireCampaignAccess(campaignId, true);
}
