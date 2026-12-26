import { NextResponse } from 'next/server';

import { searchScenarioMentions } from '@/lib/server/scenario/mentions';
import { withDM } from '@/lib/utils/api/access/as-dm';

export async function searchMentionsHandler(req: Request, campaignId: string) {
    return withDM(campaignId, 'search scenario mentions', async () => {
        const q = (new URL(req.url).searchParams.get('q') ?? '')
            .trim()
            .slice(0, 60);

        const options = await searchScenarioMentions(campaignId, q);

        return NextResponse.json(options);
    });
}
