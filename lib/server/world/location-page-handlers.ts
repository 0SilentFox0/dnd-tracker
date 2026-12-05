import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { discardUnusedLocationFile } from '@/lib/server/world/location-file-discard';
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
import type { RichDoc, RichNode } from '@/types/scenario';
import type { LocationPageResponse } from '@/types/world-location';

const imageSrcs = (node: RichNode): string[] => [
    ...(node.type === 'image' && typeof node.attrs?.src === 'string'
        ? [node.attrs.src]
        : []),
    ...(node.content ?? []).flatMap(imageSrcs),
];

function locationImagesOwned(
    campaignId: string,
    patch: { lore?: RichDoc; inside?: RichDoc; facts?: { text: RichDoc } }
) {
    return [patch.lore, patch.inside, patch.facts?.text].every(
        (doc) =>
            !doc ||
            imageSrcs({ type: 'doc', content: doc.content }).every((src) =>
                ownedLocationPath(campaignId, src)
            )
    );
}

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

        if (!locationImagesOwned(campaignId, patch))
            return errorResponse(API_ERRORS.WORLD_IMAGE_FOREIGN, 400);

        const previousBanner =
            patch.bannerUrl === undefined
                ? null
                : (await readLocationPage(markerId)).bannerUrl;

        const saved = await saveLocationPage(markerId, expectedVersion, patch);

        if (!saved) {
            const current = await readLocationPage(markerId);

            return errorResponse(API_ERRORS.WORLD_LOCATION_CONFLICT, 409, {
                currentVersion: current.version,
            });
        }

        if (
            previousBanner &&
            previousBanner !== saved.bannerUrl &&
            ownedLocationPath(campaignId, previousBanner)
        )
            await discardUnusedLocationFile(campaignId, previousBanner).catch(
                () => undefined
            );

        const response: LocationPageResponse = { page: saved, canEdit: true };

        return NextResponse.json(response);
    });
}
