import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { OVERLAY_REF_TYPES } from '@/lib/constants/show';
import { lookupShowMedia, searchShowMedia } from '@/lib/server/show/media-search';
import { requireDM } from '@/lib/utils/api/api-auth';
import { errorResponse } from '@/lib/utils/api/api-response';
import { handleApiError } from '@/lib/utils/api/error-handler';
import type { OverlayRefType } from '@/types/show-layers';

const REF_RE = new RegExp(`^(${OVERLAY_REF_TYPES.join('|')}):([\\w-]{1,64})$`);

export async function searchShowMediaHandler(req: Request, campaignId: string) {
    try {
        const access = await requireDM(campaignId);

        if (access instanceof NextResponse) return access;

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
    } catch (error) {
        return handleApiError(error, { action: 'search show media' });
    }
}
