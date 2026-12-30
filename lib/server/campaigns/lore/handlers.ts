import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { BODY_LIMITS } from '@/lib/constants/platform/body-limits';
import { updateCampaignLoreSchema } from '@/lib/schemas/campaign/lore';
import {
    readCampaignLore,
    saveCampaignLore,
} from '@/lib/server/campaigns/lore/store';
import { ownedLorePath } from '@/lib/supabase/storage/world-map-storage';
import { withDM } from '@/lib/utils/api/access/as-dm';
import { parseBody } from '@/lib/utils/api/request/parse-body';
import { errorResponse } from '@/lib/utils/api/response/api-response';
import { richDocImageSrcs } from '@/lib/utils/scenario/rich-doc-images';

export function getCampaignLoreHandler(campaignId: string) {
    return withDM(campaignId, 'read campaign lore', async () =>
        NextResponse.json(await readCampaignLore(campaignId))
    );
}

export function patchCampaignLoreHandler(req: Request, campaignId: string) {
    return withDM(campaignId, 'save campaign lore', async () => {
        const body = await parseBody(updateCampaignLoreSchema, req, undefined, {
            maxBytes: BODY_LIMITS.campaignLore,
        });

        if (body instanceof NextResponse) return body;

        const owned = body.chapters.every(({ doc }) =>
            richDocImageSrcs(doc).every((src) =>
                ownedLorePath(campaignId, src)
            )
        );

        if (!owned)
            return errorResponse(API_ERRORS.WORLD_IMAGE_FOREIGN, 400);

        const saved = await saveCampaignLore(
            campaignId,
            body.expectedVersion,
            body.chapters
        );

        return saved
            ? // the sender has the chapters: they are not sent back
              NextResponse.json({ version: saved.version })
            : errorResponse(API_ERRORS.LORE_CONFLICT, 409);
    });
}
