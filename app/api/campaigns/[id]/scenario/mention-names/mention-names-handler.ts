import { NextResponse } from 'next/server';

import { listScenarioMentionNames } from '@/lib/server/scenario/mentions';
import { withDM } from '@/lib/utils/api/access/as-dm';

export async function mentionNamesHandler(campaignId: string) {
    return withDM(campaignId, 'list scenario mention names', async () => {
        return NextResponse.json(await listScenarioMentionNames(campaignId));
    });
}
