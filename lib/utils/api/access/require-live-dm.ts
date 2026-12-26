import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { createClient } from '@/lib/supabase/server';
import { requireNonDemoDM } from '@/lib/utils/api/access/require-non-demo-dm';
import type { CampaignAccessResult } from '@/lib/utils/api/api-auth';
import { errorResponse } from '@/lib/utils/api/response/api-response';

const isRejection = (status: number | undefined) =>
    status !== undefined && status >= 400 && status < 500 && status !== 429;

/** Asks Supabase Auth: a JWT issued before a ban still passes the local claims check. Throws on an outage. */
async function isLiveUser(userId: string): Promise<boolean> {
    const supabase = await createClient();

    const {
        data: { user },
        error,
    } = await supabase.auth.getUser();

    if (error && !isRejection(error.status)) throw error;

    if (error || user?.id !== userId) return false;

    return !user.banned_until || Date.parse(user.banned_until) <= Date.now();
}

/** `requireNonDemoDM` for issuing long-lived credentials. */
export async function requireLiveNonDemoDM(
    campaignId: string
): Promise<CampaignAccessResult | NextResponse> {
    const access = await requireNonDemoDM(campaignId);

    if (access instanceof NextResponse) return access;

    return (await isLiveUser(access.userId))
        ? access
        : errorResponse(API_ERRORS.UNAUTHORIZED, 401);
}
