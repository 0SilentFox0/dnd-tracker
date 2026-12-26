import { NextResponse } from 'next/server';

import { restoreScenarioVersionSchema } from '@/lib/schemas/campaign/scenario';
import { runScenarioOperation } from '@/lib/server/scenario/action-service';
import { loadOwnedPage } from '@/lib/server/scenario/loaders';
import { OWNED_SELECT } from '@/lib/server/scenario/page-store';
import { listVersions } from '@/lib/server/scenario/versions';
import { sessionDmActor } from '@/lib/utils/api/access/actor';
import { withDM } from '@/lib/utils/api/access/as-dm';
import { parseBody } from '@/lib/utils/api/request/parse-body';

export async function listVersionsHandler(campaignId: string, pageId: string) {
    return withDM(campaignId, 'list scenario versions', async () => {
        const page = await loadOwnedPage(campaignId, pageId, OWNED_SELECT);

        if (page instanceof NextResponse) return page;

        return NextResponse.json(await listVersions(pageId));
    });
}

export async function restoreVersionHandler(
    req: Request,
    campaignId: string,
    pageId: string
) {
    return withDM(campaignId, 'restore scenario version', async (access) => {
        const body = await parseBody(restoreScenarioVersionSchema, req);

        if (body instanceof NextResponse) return body;

        const result = await runScenarioOperation(
            sessionDmActor(campaignId, access.userId),
            'restore',
            { id: pageId, versionId: body.versionId }
        );

        return NextResponse.json(result.data);
    });
}
