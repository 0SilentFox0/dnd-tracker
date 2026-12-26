import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { OVERLAY_REF_TYPES } from '@/lib/constants/media/show';
import {
    lookupShowMedia,
    searchShowMedia,
} from '@/lib/server/show/media-search';
import { withDM } from '@/lib/utils/api/access/as-dm';
import { errorResponse } from '@/lib/utils/api/response/api-response';
import type { OverlayRefType } from '@/types/media/show-layers';

const REF_RE = new RegExp(`^(${OVERLAY_REF_TYPES.join('|')}):([\\w-]{1,64})$`);

export async function searchShowMediaHandler(req: Request, campaignId: string) {
    return withDM(campaignId, 'search show media', async () => {
        const params = new URL(req.url).searchParams;

        const ref = params.get('ref');

        if (ref !== null) {
            const match = REF_RE.exec(ref);

            if (!match) return errorResponse(API_ERRORS.INVALID_QUERY, 400);

            const found = await lookupShowMedia(campaignId, {
                type: match[1] as OverlayRefType,
                id: match[2],
            });

            return NextResponse.json(found ? [found] : []);
        }

        const q = (params.get('q') ?? '').trim().slice(0, 60);

        return NextResponse.json(await searchShowMedia(campaignId, q));
    });
}
