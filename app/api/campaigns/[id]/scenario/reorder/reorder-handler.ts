import { NextResponse } from 'next/server';

import { reorderScenarioPagesSchema } from '@/lib/schemas/scenario';
import { reorderScenarioPages } from '@/lib/server/scenario/reorder';
import { sessionDmActor } from '@/lib/utils/api/actor';
import { requireDM } from '@/lib/utils/api/api-auth';
import { handleApiError } from '@/lib/utils/api/error-handler';
import { parseBody } from '@/lib/utils/api/parse-body';

export async function reorderScenarioHandler(req: Request, campaignId: string) {
    try {
        const access = await requireDM(campaignId);

        if (access instanceof NextResponse) return access;

        const body = await parseBody(reorderScenarioPagesSchema, req);

        if (body instanceof NextResponse) return body;

        return NextResponse.json(
            await reorderScenarioPages(
                sessionDmActor(campaignId, access.userId),
                body.ids
            )
        );
    } catch (error) {
        return handleApiError(error, { action: 'reorder scenario pages' });
    }
}
