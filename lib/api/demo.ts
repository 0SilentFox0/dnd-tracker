import { campaignPost } from '@/lib/api/client';
import type { ResetDemoResult } from '@/types/platform/demo';

export async function resetDemo(campaignId: string): Promise<ResetDemoResult> {
    return campaignPost<ResetDemoResult>(campaignId, '/demo/reset', {});
}
