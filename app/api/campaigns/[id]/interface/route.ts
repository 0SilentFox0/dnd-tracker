import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { uiLayoutBodySchema } from '@/lib/schemas/battle/interface';
import {
    readCampaignUi,
    saveCampaignUi,
} from '@/lib/server/campaigns/ui-layout';
import { withAccess, withDM } from '@/lib/utils/api/access/as-dm';
import { parseBody } from '@/lib/utils/api/request/parse-body';
import { privateJson } from '@/lib/utils/api/response/api-response';

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
    const { id } = await params;

    return withAccess(id, 'battle interface read', async () =>
        privateJson(await readCampaignUi(id))
    );
}

export async function PUT(req: Request, { params }: Params) {
    const { id } = await params;

    return withDM(id, 'battle interface save', async () => {
        const body = await parseBody(
            uiLayoutBodySchema,
            req,
            API_ERRORS.UI_LAYOUT_INVALID
        );

        if (body instanceof NextResponse) return body;

        return privateJson(await saveCampaignUi(id, body));
    });
}
