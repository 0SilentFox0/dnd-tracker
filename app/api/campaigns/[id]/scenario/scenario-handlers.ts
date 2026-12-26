import { NextResponse } from 'next/server';

import { createScenarioPageSchema } from '@/lib/schemas/campaign/scenario';
import { runScenarioOperation } from '@/lib/server/scenario/action-service';
import { sessionDmActor } from '@/lib/utils/api/access/actor';
import { withDM } from '@/lib/utils/api/access/as-dm';
import { parseBody } from '@/lib/utils/api/request/parse-body';

export async function createScenarioHandler(req: Request, campaignId: string) {
    return withDM(campaignId, 'create scenario page', async (access) => {
        const body = await parseBody(createScenarioPageSchema, req);

        if (body instanceof NextResponse) return body;

        const result = await runScenarioOperation(
            sessionDmActor(campaignId, access.userId),
            'create',
            { data: body }
        );

        return NextResponse.json(result.data, { status: 201 });
    });
}
