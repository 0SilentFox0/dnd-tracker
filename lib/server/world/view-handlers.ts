import { NextResponse } from 'next/server';
import { createHash } from 'node:crypto';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { worldViewQuerySchema } from '@/lib/schemas/world';
import { listLayerInputs } from '@/lib/server/world/layer-store';
import { bannersOf, withBanners } from '@/lib/server/world/location-banners';
import {
    listWorldMaps,
    readWorldMapDetail,
} from '@/lib/server/world/map-store';
import { listNoteRows } from '@/lib/server/world/note-store';
import { terrainAnimUrlFor } from '@/lib/server/world/terrain-anim-url';
import { activePlayerHeroes } from '@/lib/server/world/travel-store';
import { requireCampaignAccess } from '@/lib/utils/api/api-auth';
import { errorResponse } from '@/lib/utils/api/api-response';
import { handleApiError } from '@/lib/utils/api/error-handler';
import { ifNoneMatch, weakEtag } from '@/lib/utils/api/etag';
import {
    buildWorldView,
    type HeroInfo,
    knownMapIds,
} from '@/lib/utils/world/player-view';
import type { HeroPosition, RevealShape, WorldView } from '@/types/world';

const viewQuery = worldViewQuerySchema.partial({ mapId: true });

export async function readViewerScope(campaignId: string, heroIds: string[]) {
    const [allMaps, positionRows, revealRows] = await Promise.all([
        listWorldMaps(campaignId),
        prisma.worldPosition.findMany({
            where: { campaignId },
            select: { characterId: true, mapId: true, x: true, y: true },
        }),
        heroIds.length > 0
            ? prisma.worldReveal.findMany({
                  where: { characterId: { in: heroIds } },
                  select: { mapId: true, characterId: true, shape: true },
              })
            : [],
    ]);

    const positions: HeroPosition[] = positionRows.map((p) => ({
        characterId: p.characterId,
        mapId: p.mapId,
        x: p.x,
        y: p.y,
    }));

    const reveals = revealRows.map((r) => ({
        mapId: r.mapId,
        characterId: r.characterId,
        shape: r.shape as RevealShape,
    }));

    const root = allMaps.find((m) => !m.parentMarkerId);

    return {
        allMaps,
        positions,
        reveals,
        root,
        allowed: knownMapIds(allMaps, heroIds, positions, reveals, root?.id),
    };
}

const publicOr = (userId: string | null) =>
    userId
        ? { OR: [{ visibility: 'public' }, { authorUserId: userId }] }
        : { visibility: 'public' };

export const toHeroNames = (
    heroes: Awaited<ReturnType<typeof activePlayerHeroes>>
) =>
    new Map<string, HeroInfo>(
        heroes.map(({ id, name, avatar, controlledBy }) => [
            id,
            { name, avatar, controlledBy },
        ])
    );

async function heroNamesOf(
    campaignId: string,
    positions: { characterId: string }[]
) {
    const ids = [...new Set(positions.map((p) => p.characterId))];

    return toHeroNames(
        ids.length > 0
            ? await activePlayerHeroes(campaignId, { id: { in: ids } })
            : []
    );
}

export async function shownMapIdOf(campaignId: string) {
    const show = await prisma.campaignShow.findUnique({
        where: { campaignId },
        select: { world: true },
    });

    return (show?.world as { mapId?: string } | null | undefined)?.mapId;
}

const REVALIDATE = 'private, max-age=0, must-revalidate';

function conditionalJson(req: Request, userId: string, view: WorldView) {
    const etag = weakEtag(
        userId,
        createHash('sha1').update(JSON.stringify(view)).digest('base64url')
    );

    const response =
        ifNoneMatch(req, etag) ??
        NextResponse.json(view, { headers: { ETag: etag } });

    response.headers.set('Cache-Control', REVALIDATE);

    return response;
}

export async function viewHandler(req: Request, campaignId: string) {
    try {
        const access = await requireCampaignAccess(campaignId, false);

        if (access instanceof NextResponse) return access;

        const parsed = viewQuery.safeParse(
            Object.fromEntries(new URL(req.url).searchParams)
        );

        if (!parsed.success)
            return errorResponse(
                API_ERRORS.INVALID_BODY,
                400,
                parsed.error.issues
            );

        const { mapId, asHeroId, asParty } = parsed.data;

        if ((asHeroId || asParty) && !access.isDM)
            return errorResponse(API_ERRORS.WORLD_AS_HERO_DM_ONLY, 403);

        if (access.isDM && !asHeroId && !asParty)
            return errorResponse(API_ERRORS.INVALID_BODY, 400);

        const asHero = !!asHeroId || !!asParty;

        const heroes = await activePlayerHeroes(
            campaignId,
            asParty
                ? {}
                : asHeroId
                  ? { id: { in: [asHeroId] } }
                  : { controlledBy: access.userId }
        );

        if (asHero && heroes.length === 0)
            return errorResponse(API_ERRORS.WORLD_HERO_INVALID, 400);

        const heroIds = heroes.map((h) => h.id);

        const [
            { allMaps, positions, reveals, root, allowed: known },
            shownMapId,
        ] = await Promise.all([
            readViewerScope(campaignId, heroIds),
            access.isDM ? undefined : shownMapIdOf(campaignId),
        ]);

        const allowed = asHero ? new Set(allMaps.map((m) => m.id)) : known;

        if (shownMapId) allowed.add(shownMapId);

        const heroMap = positions.find((p) =>
            heroIds.includes(p.characterId)
        )?.mapId;

        const target =
            mapId ??
            (heroMap && allowed.has(heroMap)
                ? heroMap
                : (root ?? allMaps[0])?.id);

        const summary = allMaps.find((m) => m.id === target);

        if (!target || !summary || !allowed.has(target))
            return errorResponse(API_ERRORS.WORLD_MAP_NOT_FOUND, 404);

        const [detail, banners, layers, notes, heroNames, animUrl] = await Promise.all([
            readWorldMapDetail(target),
            bannersOf([target]),
            listLayerInputs(target),
            listNoteRows(target, publicOr(asHero ? null : access.userId)),
            heroNamesOf(campaignId, positions),
            terrainAnimUrlFor(target, summary.imageUrl),
        ]);

        if (!detail) return errorResponse(API_ERRORS.WORLD_MAP_NOT_FOUND, 404);

        return conditionalJson(
            req,
            access.userId,
            buildWorldView({
                map: detail.map,
                animUrl,
                markers: withBanners(detail.markers, banners),
                layers,
                allMaps,
                positions,
                heroNames,
                reveals,
                notes,
                viewer: {
                    userId: access.userId,
                    heroIds,
                    asHero,
                },
            })
        );
    } catch (error) {
        return handleApiError(error, { action: 'world view' });
    }
}
