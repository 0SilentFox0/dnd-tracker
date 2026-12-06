import { getSessionUserId } from '@/lib/auth';
import { ensureDemoCopy } from '@/lib/server/demo';
import { checkDemoRateLimit } from '@/lib/server/demo/rate-limit';
import { DEMO_FAILED_NOTICE } from '@/lib/utils/campaigns/notice';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(request: Request) {
    const to = (path: string) =>
        new Response(null, { status: 307, headers: { Location: path } });

    if (
        request.headers.has('next-router-prefetch') ||
        request.headers.get('purpose') === 'prefetch'
    )
        return new Response(null, { status: 204 });

    const userId = await getSessionUserId();

    if (!userId) return to('/sign-in?next=%2Fdemo');

    if (await checkDemoRateLimit(userId, 'demo-create'))
        return to(`/campaigns?notice=${DEMO_FAILED_NOTICE}`);

    try {
        const { campaignId } = await ensureDemoCopy(userId);

        return to(`/campaigns/${campaignId}`);
    } catch (error) {
        console.error('Demo copy failed:', error);

        return to(`/campaigns?notice=${DEMO_FAILED_NOTICE}`);
    }
}
