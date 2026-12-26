import { NextResponse } from 'next/server';

import { loadScenarioIndex } from '@/lib/server/scenario/index-store';
import { withDM } from '@/lib/utils/api/access/as-dm';

export async function scenarioIndexHandler(campaignId: string) {
    return withDM(campaignId, 'get scenario index', async () => {
        return NextResponse.json(await loadScenarioIndex(campaignId));
    });
}
