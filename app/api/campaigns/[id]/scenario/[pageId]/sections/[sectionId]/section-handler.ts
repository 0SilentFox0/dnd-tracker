import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { scenarioSectionPatchSchema } from '@/lib/schemas/campaign/scenario';
import { withCampaignRuntimeWrite } from '@/lib/server/content/write';
import {
    markPlayedWhenComplete,
    settleContentWrite,
} from '@/lib/server/scenario/action-service/write';
import { loadOwnedPage } from '@/lib/server/scenario/loaders';
import {
    InvalidScenarioContentError,
    OWNED_WITH_CONTENT_SELECT,
    readContentStrict,
    updatePageContentIfVersion,
} from '@/lib/server/scenario/page-store';
import { requireDM } from '@/lib/utils/api/api-auth';
import { parseBody } from '@/lib/utils/api/request/parse-body';
import { errorResponse } from '@/lib/utils/api/response/api-response';
import { handleApiError } from '@/lib/utils/api/response/error-handler';
import { updateSection } from '@/lib/utils/scenario/structure';

export async function patchScenarioSectionHandler(
    req: Request,
    campaignId: string,
    pageId: string,
    sectionId: string
) {
    try {
        const access = await requireDM(campaignId);

        if (access instanceof NextResponse) return access;

        const body = await parseBody(scenarioSectionPatchSchema, req);

        if (body instanceof NextResponse) return body;

        return await withCampaignRuntimeWrite(campaignId, async () => {
            const page = await loadOwnedPage(
                campaignId,
                pageId,
                OWNED_WITH_CONTENT_SELECT
            );

            if (page instanceof NextResponse) return page;

            const content = readContentStrict(page.content);

            if (!content.sections.some((s) => s.id === sectionId))
                return errorResponse(
                    API_ERRORS.SCENARIO_SECTION_NOT_FOUND,
                    404
                );

            const next = updateSection(content, sectionId, {
                ...(body.played !== undefined && { played: body.played }),
                ...(body.revealed !== undefined && {
                    revealedAt: body.revealed ? new Date().toISOString() : null,
                }),
            });

            if (!(await updatePageContentIfVersion(pageId, page.version, next)))
                return errorResponse(API_ERRORS.SCENARIO_CONFLICT, 409);

            await settleContentWrite(
                campaignId,
                { ...page, version: page.version + 1 },
                content,
                next
            );
            await markPlayedWhenComplete(pageId, next);

            return NextResponse.json({
                version: page.version + 1,
                section: next.sections.find((s) => s.id === sectionId),
            });
        });
    } catch (error) {
        if (error instanceof InvalidScenarioContentError)
            return errorResponse(API_ERRORS.SCENARIO_CONTENT_INVALID, 500);

        return handleApiError(error, { action: 'patch scenario section' });
    }
}
