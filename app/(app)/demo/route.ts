import { NextResponse } from 'next/server';

import { getSessionUserId } from '@/lib/auth';
import { ensureDemoCopy } from '@/lib/server/demo';
import { DEMO_FAILED_NOTICE } from '@/lib/utils/campaigns/notice';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(req: Request) {
    const to = (path: string) => NextResponse.redirect(new URL(path, req.url));

    const userId = await getSessionUserId();

    if (!userId) return to('/sign-in?next=%2Fdemo');

    try {
        const { campaignId } = await ensureDemoCopy(userId);

        return to(`/campaigns/${campaignId}`);
    } catch (error) {
        console.error('Demo copy failed:', error);

        return to(`/campaigns?notice=${DEMO_FAILED_NOTICE}`);
    }
}
