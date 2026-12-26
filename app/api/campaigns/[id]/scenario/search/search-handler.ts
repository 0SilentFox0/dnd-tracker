import { NextResponse } from 'next/server';

import { searchScenarioPages } from '@/lib/server/scenario/search';
import { withDM } from '@/lib/utils/api/access/as-dm';

export async function searchScenarioHandler(req: Request, campaignId: string) {
    return withDM(campaignId, 'search scenario', async () => {
        const q = (new URL(req.url).searchParams.get('q') ?? '')
            .trim()
            .slice(0, 100);

        if (q.length < 2) return NextResponse.json([]);

        const hits = await searchScenarioPages(campaignId, q);

        return NextResponse.json(hits);
    });
}
