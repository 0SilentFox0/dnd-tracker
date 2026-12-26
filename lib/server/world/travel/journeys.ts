import type { WorldMap as WorldMapRow } from '@prisma/client';
import type { z } from 'zod';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import type {
    enterSchema,
    exitSchema,
    restWorldSchema,
    travelSchema,
} from '@/lib/schemas/campaign/world';
import { tickGameClock } from '@/lib/server/campaigns/game-clock';
import { ContentError } from '@/lib/server/content/errors';
import { applyWorldRest } from '@/lib/server/world/travel/rest';
import {
    activePlayerHeroes,
    commitTravel,
    readPositions,
    runJourney,
    toDmHeroes,
    writeRestLog,
} from '@/lib/server/world/travel/store';
import { travelToPoint } from '@/lib/server/world/travel/to-point';
import type { WorldChange } from '@/lib/server/world/world-change';
import type { CampaignAccessResult } from '@/lib/utils/api/api-auth';
import { planEnter, planExit, type TravelPlan } from '@/lib/utils/world/travel';
import type { TravelRest, WorldHero } from '@/types/campaign/world';

type Heroes = { id: string; name: string; avatar: string | null }[];

export type Journey = {
    mapId: string;
    heroes: Heroes;
    positions: WorldHero[];
    change: WorldChange;
};

async function requireHeroes(
    campaignId: string,
    ids: string[]
): Promise<Heroes> {
    const heroes = await activePlayerHeroes(campaignId, { id: { in: ids } });

    if (heroes.length !== ids.length)
        throw new ContentError(API_ERRORS.WORLD_HERO_INVALID, 400);

    return heroes;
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

    if (cost.minutes)
        await tickGameClock(
            access.campaign.id,
            cost.minutes,
            access.campaign.rules
        );
}

function arrived(
    mapId: string,
    heroes: Heroes,
    plan: TravelPlan,
    change: WorldChange
): Journey {
    const at = new Map(
        plan.moves.map((m) => [m.characterId, { mapId, x: m.to.x, y: m.to.y }])
    );

    return {
        mapId,
        heroes,
        positions: toDmHeroes(heroes, (id) => at.get(id)),
        change,
    };
}

export async function travelOnMap(
    access: CampaignAccessResult,
    map: WorldMapRow,
    body: z.infer<typeof travelSchema>
): Promise<Journey> {
    const { characterIds } = body;

    const campaignId = access.campaign.id;

    const heroes = await requireHeroes(campaignId, characterIds);

    const plan = await runJourney(campaignId, async () => {
        await payForJourney(access, body);

        return travelToPoint({
            campaignId,
            userId: access.userId,
            map,
            body,
            characterIds,
            positions: await readPositions(characterIds),
        });
    });

    return arrived(map.id, heroes, plan, plan.change);
}

export async function enterNestedMap(
    access: CampaignAccessResult,
    marker: { id: string; mapId: string; childMap: { id: string } | null },
    body: z.infer<typeof enterSchema>
): Promise<Journey> {
    const { characterIds } = body;

    const campaignId = access.campaign.id;

    const child =
        marker.childMap &&
        (await prisma.worldMap.findUnique({
            where: { id: marker.childMap.id },
        }));

    if (!child) throw new ContentError(API_ERRORS.WORLD_MARKER_NO_CHILD, 409);

    const heroes = await requireHeroes(campaignId, characterIds);

    const plan = planEnter({ marker, childMap: child, characterIds });

    const change = await runJourney(campaignId, async () => {
        await payForJourney(access, body);

        return commitTravel({
            campaignId,
            userId: access.userId,
            dest: child,
            plan,
            positions: await readPositions(characterIds),
            rest: body.rest,
            toMarkerId: null,
            kind: 'enter',
        });
    });

    return arrived(child.id, heroes, plan, change);
}

export async function exitToParentMap(
    access: CampaignAccessResult,
    map: { id: string; parentMarkerId: string | null },
    body: z.infer<typeof exitSchema>
): Promise<Journey> {
    const { characterIds } = body;

    const campaignId = access.campaign.id;

    const parentMarker = map.parentMarkerId
        ? await prisma.worldMarker.findUnique({
              where: { id: map.parentMarkerId },
              select: { id: true, mapId: true, x: true, y: true },
          })
        : null;

    if (!parentMarker) throw new ContentError(API_ERRORS.WORLD_NOT_NESTED, 409);

    const heroes = await requireHeroes(campaignId, characterIds);

    const dest = await prisma.worldMap.findUnique({
        where: { id: parentMarker.mapId },
    });

    if (!dest) throw new ContentError(API_ERRORS.WORLD_MAP_NOT_FOUND, 404);

    const plan = planExit({ map: { id: map.id, parentMarker }, characterIds });

    const change = await runJourney(campaignId, async () => {
        const positions = await positionsOn(map.id, characterIds);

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

    return arrived(dest.id, heroes, plan, change);
}

export async function restOnMap(
    access: CampaignAccessResult,
    map: { id: string },
    body: z.infer<typeof restWorldSchema>
): Promise<{ heroes: Heroes; applied: boolean }> {
    const { characterIds, kind } = body;

    const campaignId = access.campaign.id;

    const heroes = await requireHeroes(campaignId, characterIds);

    const applied = await runJourney(campaignId, async () => {
        const positions = await positionsOn(map.id, characterIds);

        const rest = await applyWorldRest(access, kind, characterIds);

        const first = positions.get(characterIds[0]);

        if (rest.applied && first)
            await writeRestLog({
                campaignId,
                userId: access.userId,
                mapId: map.id,
                kind,
                characterIds,
                at: { x: first.x, y: first.y },
            });

        return rest.applied;
    });

    return { heroes, applied };
}
