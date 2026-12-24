import { NextResponse } from 'next/server';

import '@/lib/server/systems/registry';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { TRAVEL_LOG_LIMIT } from '@/lib/constants/world';
import { prisma } from '@/lib/db';
import {
    enterSchema,
    exitSchema,
    restWorldSchema,
    travelSchema,
} from '@/lib/schemas/world';
import { tickGameClock } from '@/lib/server/campaigns/game-clock';
import { ContentError } from '@/lib/server/content/errors';
import { ownedMap, ownedMarker } from '@/lib/server/world/map-handlers';
import { applyWorldRest } from '@/lib/server/world/rest';
import { readTravelLog } from '@/lib/server/world/travel-log';
import {
    activePlayerHeroes,
    commitTravel,
    readPositions,
    runJourney,
    toDmHeroes,
    writeRestLog,
} from '@/lib/server/world/travel-store';
import { travelToPoint } from '@/lib/server/world/travel-to-point';
import { publishWorldChanged } from '@/lib/server/world/world-events';
import {
    type CampaignAccessResult,
    requireCampaignAccess,
} from '@/lib/utils/api/api-auth';
import { errorResponse } from '@/lib/utils/api/api-response';
import { withDM } from '@/lib/utils/api/as-dm';
import { handleApiError } from '@/lib/utils/api/error-handler';
import { parseBody } from '@/lib/utils/api/parse-body';
import { planEnter, planExit, type TravelPlan } from '@/lib/utils/world/travel';
import type { TravelRest, WorldHero } from '@/types/world';

type Heroes = { id: string; name: string; avatar: string | null }[];

async function validHeroes(
    campaignId: string,
    ids: string[]
): Promise<Heroes | NextResponse> {
    const heroes = await activePlayerHeroes(campaignId, { id: { in: ids } });

    return heroes.length === ids.length
        ? heroes
        : errorResponse(API_ERRORS.WORLD_HERO_INVALID, 400);
}

/** Read inside the journey: a parallel one may have moved the heroes since the request was checked. */
async function positionsOn(mapId: string, characterIds: string[]) {
    const positions = await readPositions(characterIds);

    if (characterIds.some((id) => positions.get(id)?.mapId !== mapId))
        throw new ContentError(API_ERRORS.WORLD_HERO_INVALID, 400);

    return positions;
}

async function payForJourney(
    access: CampaignAccessResult,
    cost: { rest: TravelRest; minutes?: number; characterIds: string[] }
) {
    await applyWorldRest(access, cost.rest, cost.characterIds);

    if (cost.minutes) await tickGameClock(access.campaign.id, cost.minutes);
}

function respond(
    heroes: Heroes,
    plan: TravelPlan,
    mapId: string
): NextResponse {
    const at = new Map(
        plan.moves.map((m) => [m.characterId, { mapId, x: m.to.x, y: m.to.y }])
    );

    const positions: WorldHero[] = toDmHeroes(heroes, (id) => at.get(id));

    return NextResponse.json({ ok: true, positions });
}

export function travelHandler(req: Request, campaignId: string) {
    return withDM(campaignId, 'world travel', async (access) => {
        const body = await parseBody(travelSchema, req);

        if (body instanceof NextResponse) return body;

        const map = await ownedMap(campaignId, body.mapId);

        if (map instanceof NextResponse) return map;

        const heroes = await validHeroes(campaignId, body.characterIds);

        if (heroes instanceof NextResponse) return heroes;

        const plan = await runJourney(campaignId, async () => {
            await payForJourney(access, body);

            return travelToPoint({
                campaignId,
                userId: access.userId,
                map,
                body,
                characterIds: body.characterIds,
                positions: await readPositions(body.characterIds),
            });
        });

        publishWorldChanged(campaignId, map.id, plan.change);

        return respond(heroes, plan, map.id);
    });
}

export function restHandler(req: Request, campaignId: string) {
    return withDM(campaignId, 'world rest', async (access) => {
        const body = await parseBody(restWorldSchema, req);

        if (body instanceof NextResponse) return body;

        const map = await ownedMap(campaignId, body.mapId);

        if (map instanceof NextResponse) return map;

        const heroes = await validHeroes(campaignId, body.characterIds);

        if (heroes instanceof NextResponse) return heroes;

        const applied = await runJourney(campaignId, async () => {
            const positions = await positionsOn(map.id, body.characterIds);

            const rest = await applyWorldRest(
                access,
                body.kind,
                body.characterIds
            );

            const first = positions.get(body.characterIds[0]);

            if (rest.applied && first)
                await writeRestLog({
                    campaignId,
                    userId: access.userId,
                    mapId: map.id,
                    kind: body.kind,
                    characterIds: body.characterIds,
                    at: { x: first.x, y: first.y },
                });

            return rest.applied;
        });

        if (applied)
            publishWorldChanged(campaignId, map.id, {
                kind: 'log',
                travelled: body.characterIds,
            });

        return NextResponse.json({ ok: true, applied });
    });
}

export function enterHandler(req: Request, campaignId: string) {
    return withDM(campaignId, 'world enter', async (access) => {
        const body = await parseBody(enterSchema, req);

        if (body instanceof NextResponse) return body;

        const marker = await ownedMarker(campaignId, body.markerId);

        if (marker instanceof NextResponse) return marker;

        const child = marker.childMap
            ? await prisma.worldMap.findUnique({
                  where: { id: marker.childMap.id },
              })
            : null;

        if (!child) return errorResponse(API_ERRORS.WORLD_MARKER_NO_CHILD, 409);

        const heroes = await validHeroes(campaignId, body.characterIds);

        if (heroes instanceof NextResponse) return heroes;

        const plan = planEnter({
            marker,
            childMap: child,
            characterIds: body.characterIds,
        });

        const change = await runJourney(campaignId, async () => {
            await payForJourney(access, body);

            return commitTravel({
                campaignId,
                userId: access.userId,
                dest: child,
                plan,
                positions: await readPositions(body.characterIds),
                rest: body.rest,
                toMarkerId: null,
                kind: 'enter',
            });
        });

        publishWorldChanged(campaignId, child.id, change);

        return respond(heroes, plan, child.id);
    });
}

export function exitHandler(req: Request, campaignId: string) {
    return withDM(campaignId, 'world exit', async (access) => {
        const body = await parseBody(exitSchema, req);

        if (body instanceof NextResponse) return body;

        const map = await ownedMap(campaignId, body.mapId);

        if (map instanceof NextResponse) return map;

        const parentMarker = map.parentMarkerId
            ? await prisma.worldMarker.findUnique({
                  where: { id: map.parentMarkerId },
                  select: { id: true, mapId: true, x: true, y: true },
              })
            : null;

        if (!parentMarker)
            return errorResponse(API_ERRORS.WORLD_NOT_NESTED, 409);

        const heroes = await validHeroes(campaignId, body.characterIds);

        if (heroes instanceof NextResponse) return heroes;

        const dest = await prisma.worldMap.findUnique({
            where: { id: parentMarker.mapId },
        });

        if (!dest) return errorResponse(API_ERRORS.WORLD_MAP_NOT_FOUND, 404);

        const plan = planExit({
            map: { id: map.id, parentMarker },
            characterIds: body.characterIds,
        });

        const change = await runJourney(campaignId, async () => {
            const positions = await positionsOn(map.id, body.characterIds);

            await payForJourney(access, body);

            return commitTravel({
                campaignId,
                userId: access.userId,
                dest,
                plan,
                positions,
                rest: body.rest,
                toMarkerId: parentMarker.id,
                kind: 'exit',
            });
        });

        publishWorldChanged(campaignId, dest.id, change);

        return respond(heroes, plan, dest.id);
    });
}

export async function logHandler(campaignId: string) {
    try {
        const access = await requireCampaignAccess(campaignId, false);

        if (access instanceof NextResponse) return access;

        if (access.isDM)
            return NextResponse.json(
                await readTravelLog(campaignId, TRAVEL_LOG_LIMIT)
            );

        const mine = await activePlayerHeroes(campaignId, {
            controlledBy: access.userId,
        });

        if (mine.length === 0) return NextResponse.json([]);

        return NextResponse.json(
            await readTravelLog(campaignId, TRAVEL_LOG_LIMIT, {
                userId: access.userId,
                heroIds: mine.map((h) => h.id),
            })
        );
    } catch (error) {
        return handleApiError(error, { action: 'world travel log' });
    }
}
