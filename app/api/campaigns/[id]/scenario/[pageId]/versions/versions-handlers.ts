import { NextResponse } from 'next/server';

import { restoreScenarioVersionSchema } from '@/lib/schemas/scenario';
import { runScenarioOperation } from '@/lib/server/scenario/action-service';
import { loadOwnedPage } from '@/lib/server/scenario/loaders';
import { OWNED_SELECT } from '@/lib/server/scenario/page-store';
import { listVersions } from '@/lib/server/scenario/versions';
import { sessionDmActor } from '@/lib/utils/api/actor';
import { requireDM } from '@/lib/utils/api/api-auth';
import { handleApiError } from '@/lib/utils/api/error-handler';
import { parseBody } from '@/lib/utils/api/parse-body';

export async function listVersionsHandler(campaignId: string, pageId: string) {
    try {
        const access = await requireDM(campaignId);

        if (access instanceof NextResponse) return access;

        const page = await loadOwnedPage(campaignId, pageId, OWNED_SELECT);

        if (page instanceof NextResponse) return page;

        return NextResponse.json(await listVersions(pageId));
    } catch (error) {
        return handleApiError(error, { action: 'list scenario versions' });
    }
}

export async function restoreVersionHandler(
    req: Request,
    campaignId: string,
    pageId: string
) {
    try {
        const access = await requireDM(campaignId);

        if (access instanceof NextResponse) return access;

        const body = await parseBody(restoreScenarioVersionSchema, req);

        if (body instanceof NextResponse) return body;

        const result = await runScenarioOperation(
            sessionDmActor(campaignId, access.userId),
            'restore',
            { id: pageId, versionId: body.versionId }
        );

        return NextResponse.json(result.data);
    } catch (error) {
        return handleApiError(error, { action: 'restore scenario version' });
    }
}
