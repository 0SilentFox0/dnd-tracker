import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { markerVisibleToPlayer } from '@/lib/server/world/location-page-access';
import { updateLocationPageSchema } from '@/lib/server/world/location-page-schema';
import {
    readLocationPage,
    saveLocationPage,
} from '@/lib/server/world/location-page-store';
import { ownedMarker } from '@/lib/server/world/map-handlers';
import { ownedLocationPath } from '@/lib/supabase/world-map-storage';
import { requireCampaignAccess } from '@/lib/utils/api/api-auth';
import { errorResponse } from '@/lib/utils/api/api-response';
import { withDM } from '@/lib/utils/api/as-dm';
import { handleApiError } from '@/lib/utils/api/error-handler';
import { parseBody } from '@/lib/utils/api/parse-body';
import { toPlayerPage } from '@/lib/utils/world/location-page-view';
import type { LocationPageResponse } from '@/types/world-location';

export async function getLocationPageHandler(
    campaignId: string,
    markerId: string
) {
    try {
        const access = await requireCampaignAccess(campaignId, false, {
            allowDemo: true,
        });

        if (access instanceof NextResponse) return access;

        const owned = await ownedMarker(campaignId, markerId);

        if (owned instanceof NextResponse) return owned;

        if (
            !access.isDM &&
            !(await markerVisibleToPlayer(campaignId, markerId, access))
        )
            return errorResponse(API_ERRORS.WORLD_MARKER_NOT_FOUND, 404);

        const page = await readLocationPage(markerId);

        const body: LocationPageResponse = access.isDM
            ? { page, canEdit: true }
            : { page: toPlayerPage(page), canEdit: false };

        return NextResponse.json(body);
    } catch (error) {
        return handleApiError(error, { action: 'read location page' });
    }
}

export function putLocationPageHandler(
    req: Request,
    campaignId: string,
    markerId: string
) {
    return withDM(campaignId, 'save location page', async () => {
        const owned = await ownedMarker(campaignId, markerId);

        if (owned instanceof NextResponse) return owned;

        const body = await parseBody(updateLocationPageSchema, req);

        if (body instanceof NextResponse) return body;

        const { expectedVersion, ...patch } = body;

        if (patch.bannerUrl && !ownedLocationPath(campaignId, patch.bannerUrl))
            return errorResponse(API_ERRORS.WORLD_IMAGE_FOREIGN, 400);

        const saved = await saveLocationPage(markerId, expectedVersion, patch);

        if (!saved) {
            const current = await readLocationPage(markerId);

            return errorResponse(API_ERRORS.WORLD_LOCATION_CONFLICT, 409, {
                currentVersion: current.version,
            });
        }

        const response: LocationPageResponse = { page: saved, canEdit: true };

        return NextResponse.json(response);
    });
}
