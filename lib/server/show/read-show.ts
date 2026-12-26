import { NextResponse } from 'next/server';

import { readShowState } from '@/lib/server/show/show-store';
import { showForViewer } from '@/lib/server/show/viewer-show';
import { withAccess } from '@/lib/utils/api/as-dm';
import type { ShowResponse } from '@/types/show';

export async function readShow(campaignId: string): Promise<NextResponse> {
    return withAccess(campaignId, 'read show', async (access) => {
        const body: ShowResponse = {
            show: await showForViewer(
                campaignId,
                access,
                await readShowState(campaignId)
            ),
        };

        return NextResponse.json(body, {
            headers: { 'Cache-Control': 'no-store' },
        });
    });
}
