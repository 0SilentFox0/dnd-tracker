import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { discardUnusedLocationFile } from '@/lib/server/world/location-file-discard';
import { loadLocationCollected } from '@/lib/server/world/location-inside';
import {
    playerLocationScope,
    readLocationMarkerRow,
} from '@/lib/server/world/location-page-access';
import { updateLocationPageSchema } from '@/lib/server/world/location-page-schema';
import {
    type LocationPagePatch,
    readLocationPage,
    readLocationPageMeta,
    saveLocationPage,
} from '@/lib/server/world/location-page-store';
import { ownedMarker } from '@/lib/server/world/map-handlers';
import { ownedLocationPath } from '@/lib/supabase/world-map-storage';
import { requireCampaignAccess } from '@/lib/utils/api/api-auth';
import { errorResponse } from '@/lib/utils/api/api-response';
import { withDM } from '@/lib/utils/api/as-dm';
import { handleApiError } from '@/lib/utils/api/error-handler';
import { parseBody } from '@/lib/utils/api/parse-body';
import { fromJson } from '@/lib/utils/common/json';
import { toPlayerPage } from '@/lib/utils/world/location-page-view';
import type { RichDoc, RichNode } from '@/types/scenario';
import type {
    LocationFacts,
    LocationPage,
    LocationPageResponse,
    LocationPageSaveResponse,
} from '@/types/world-location';

const imageSrcs = (node: RichNode): string[] => [
    ...(node.type === 'image' && typeof node.attrs?.src === 'string'
        ? [node.attrs.src]
        : []),
    ...(node.content ?? []).flatMap(imageSrcs),
];

function locationImagesOwned(
    campaignId: string,
    patch: {
        lore?: RichDoc
        inside?: RichDoc
        facts?: { text: RichDoc }
    }
) {
    return [patch.lore, patch.inside, patch.facts?.text].every(
        (doc) =>
            !doc ||
            doc.content
                .flatMap(imageSrcs)
                .every((src) => ownedLocationPath(campaignId, src))
    );
}

type PreviousPage = {
    bannerUrl: string | null
    gallery: string[]
    lore?: RichDoc
    facts?: LocationFacts
    inside?: RichDoc
    battleIds: string[]
    trackIds: string[]
};

const docSrcs = (
    page: Partial<Pick<LocationPage, 'lore' | 'inside' | 'facts'>>,
    only: Partial<Pick<LocationPagePatch, 'lore' | 'inside' | 'facts'>> | null
) =>
    [
        only?.lore ? page.lore : null,
        only?.inside ? page.inside : null,
        only?.facts ? page.facts?.text : null,
    ].flatMap((doc) => doc?.content.flatMap(imageSrcs) ?? []);

async function readPreviousPage(
    markerId: string,
    patch: LocationPagePatch
): Promise<PreviousPage> {
    const row = await prisma.worldLocationPage.findUnique({
        where: { markerId },
        select: {
            bannerUrl: true,
            gallery: true,
            battleIds: true,
            trackIds: true,
            lore: !!patch.lore,
            facts: !!patch.facts,
            inside: !!patch.inside,
        },
    });

    return {
        bannerUrl: row?.bannerUrl ?? null,
        gallery: row ? fromJson<string[]>(row.gallery) : [],
        battleIds: row?.battleIds ?? [],
        trackIds: row?.trackIds ?? [],
        lore: row?.lore ? fromJson<RichDoc>(row.lore) : undefined,
        facts: row?.facts ? fromJson<LocationFacts>(row.facts) : undefined,
        inside: row?.inside ? fromJson<RichDoc>(row.inside) : undefined,
    };
}

async function linksOwned(
    campaignId: string,
    patch: { battleIds?: string[]; trackIds?: string[] },
    previous: Pick<PreviousPage, 'battleIds' | 'trackIds'>
) {
    const battleIds = (patch.battleIds ?? []).filter(
        (id) => !previous.battleIds.includes(id)
    );

    const trackIds = (patch.trackIds ?? []).filter(
        (id) => !previous.trackIds.includes(id)
    );

    const [battles, tracks] = await Promise.all([
        battleIds.length
            ? prisma.battleScene.count({
                  where: { campaignId, id: { in: battleIds } },
              })
            : 0,
        trackIds.length
            ? prisma.campaignTrack.count({
                  where: { campaignId, id: { in: trackIds } },
              })
            : 0,
    ]);

    return battles === battleIds.length && tracks === trackIds.length;
}

export async function getLocationPageHandler(
    campaignId: string,
    markerId: string
) {
    try {
        const access = await requireCampaignAccess(campaignId, false);

        if (access instanceof NextResponse) return access;

        const owned = await ownedMarker(campaignId, markerId);

        if (owned instanceof NextResponse) return owned;

        const row = await readLocationMarkerRow(markerId);

        if (!row) return errorResponse(API_ERRORS.WORLD_MARKER_NOT_FOUND, 404);

        const scope = access.isDM
            ? null
            : await playerLocationScope(campaignId, row, access);

        if (scope && !scope.visible)
            return errorResponse(API_ERRORS.WORLD_MARKER_NOT_FOUND, 404);

        const [page, collected] = await Promise.all([
            readLocationPage(markerId),
            loadLocationCollected(campaignId, row, scope),
        ]);

        const body: LocationPageResponse = access.isDM
            ? { page, canEdit: true, collected }
            : { page: toPlayerPage(page), canEdit: false, collected };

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

        if (
            (patch.bannerUrl &&
                !ownedLocationPath(campaignId, patch.bannerUrl)) ||
            patch.gallery?.some((url) => !ownedLocationPath(campaignId, url)) ||
            !locationImagesOwned(campaignId, patch)
        )
            return errorResponse(API_ERRORS.WORLD_IMAGE_FOREIGN, 400);

        const previous = await readPreviousPage(markerId, patch);

        if (!(await linksOwned(campaignId, patch, previous)))
            return errorResponse(API_ERRORS.WORLD_LINK_FOREIGN, 400);

        const trackFiles = ['bannerUrl', 'gallery', 'lore', 'facts', 'inside'].some(
            (k) => k in patch
        );

        const saved = await saveLocationPage(markerId, expectedVersion, patch);

        if (!saved) {
            const { version } = await readLocationPageMeta(markerId);

            return errorResponse(API_ERRORS.WORLD_LOCATION_CONFLICT, 409, {
                currentVersion: version,
            });
        }

        const kept = new Set([
            saved.bannerUrl,
            ...saved.gallery,
            ...docSrcs(saved, patch),
        ]);

        const dropped = trackFiles
            ? [
                  ...(patch.bannerUrl !== undefined && previous.bannerUrl
                      ? [previous.bannerUrl]
                      : []),
                  ...previous.gallery,
                  ...docSrcs(previous, patch),
              ].filter((url) => !kept.has(url) && ownedLocationPath(campaignId, url))
            : [];

        await Promise.all(
            [...new Set(dropped)].map((url) =>
                discardUnusedLocationFile(campaignId, url).catch(
                    () => undefined
                )
            )
        );

        const response: LocationPageSaveResponse = {
            page: saved,
            canEdit: true,
        };

        return NextResponse.json(response);
    });
}
