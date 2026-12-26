import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { SCENARIO_MAX_CONTENT_BYTES } from '@/lib/constants/campaign/scenario';
import {
    saveScenarioContentSchema,
    updateScenarioMetaSchema,
} from '@/lib/schemas/campaign/scenario';
import {
    runScenarioOperation,
    saveScenarioContent,
} from '@/lib/server/scenario/action-service';
import { sessionDmActor } from '@/lib/utils/api/access/actor';
import { withDM } from '@/lib/utils/api/access/as-dm';
import { parseBody } from '@/lib/utils/api/request/parse-body';
import { errorResponse } from '@/lib/utils/api/response/api-response';

export async function saveScenarioContentHandler(
    req: Request,
    campaignId: string,
    pageId: string
) {
    return withDM(campaignId, 'save scenario page', async (access) => {
        const body = await parseBody(saveScenarioContentSchema, req);

        if (body instanceof NextResponse) return body;

        if (
            Buffer.byteLength(JSON.stringify(body.content)) >
            SCENARIO_MAX_CONTENT_BYTES
        )
            return errorResponse(API_ERRORS.SCENARIO_TOO_LARGE, 413);

        const page = await saveScenarioContent(
            sessionDmActor(campaignId, access.userId),
            pageId,
            body.content,
            body.expectedVersion,
            false
        );

        return NextResponse.json({ version: page.version });
    });
}

export async function updateScenarioMetaHandler(
    req: Request,
    campaignId: string,
    pageId: string
) {
    return withDM(campaignId, 'update scenario page', async (access) => {
        const body = await parseBody(updateScenarioMetaSchema, req);

        if (body instanceof NextResponse) return body;

        const result = await runScenarioOperation(
            sessionDmActor(campaignId, access.userId),
            'meta',
            { id: pageId, patch: body }
        );

        return NextResponse.json(result.data);
    });
}

export async function deleteScenarioPageHandler(
    campaignId: string,
    pageId: string
) {
    return withDM(campaignId, 'delete scenario page', async (access) => {
        await runScenarioOperation(
            sessionDmActor(campaignId, access.userId),
            'delete',
            { id: pageId }
        );

        return NextResponse.json({ ok: true });
    });
}
