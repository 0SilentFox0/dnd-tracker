import { NextResponse } from 'next/server';

import { reorderScenarioPagesSchema } from '@/lib/schemas/campaign/scenario';
import { reorderScenarioPages } from '@/lib/server/scenario/reorder';
import { sessionDmActor } from '@/lib/utils/api/access/actor';
import { withDM } from '@/lib/utils/api/access/as-dm';
import { parseBody } from '@/lib/utils/api/request/parse-body';

export async function reorderScenarioHandler(req: Request, campaignId: string) {
    return withDM(campaignId, 'reorder scenario pages', async (access) => {
        const body = await parseBody(reorderScenarioPagesSchema, req);

        if (body instanceof NextResponse) return body;

        return NextResponse.json(
            await reorderScenarioPages(
                sessionDmActor(campaignId, access.userId),
                body.ids
            )
        );
    });
}
