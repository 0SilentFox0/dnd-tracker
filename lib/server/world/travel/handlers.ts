import { NextResponse } from 'next/server';

import '@/lib/server/systems/registry';
import { TRAVEL_LOG_LIMIT } from '@/lib/constants/campaign/world';
import {
    enterSchema,
    exitSchema,
    restWorldSchema,
    travelSchema,
} from '@/lib/schemas/campaign/world';
import { ownedMap, ownedMarker } from '@/lib/server/world/map/handlers';
import {
    enterNestedMap,
    exitToParentMap,
    type Journey,
    restOnMap,
    travelOnMap,
} from '@/lib/server/world/travel/journeys';
import { readTravelLog } from '@/lib/server/world/travel/log';
import { activePlayerHeroes } from '@/lib/server/world/travel/store';
import { publishWorldChanged } from '@/lib/server/world/world-events';
import { withAccess, withDM } from '@/lib/utils/api/access/as-dm';
import { parseBody } from '@/lib/utils/api/request/parse-body';

const answer = ({ positions }: Journey) =>
    NextResponse.json({ ok: true, positions });

export function travelHandler(req: Request, campaignId: string) {
    return withDM(campaignId, 'world travel', async (access) => {
        const body = await parseBody(travelSchema, req);

        if (body instanceof NextResponse) return body;

        const map = await ownedMap(campaignId, body.mapId);

        if (map instanceof NextResponse) return map;

        const journey = await travelOnMap(access, map, body);

        publishWorldChanged(campaignId, journey.mapId, journey.change);

        return answer(journey);
    });
}

export function restHandler(req: Request, campaignId: string) {
    return withDM(campaignId, 'world rest', async (access) => {
        const body = await parseBody(restWorldSchema, req);

        if (body instanceof NextResponse) return body;

        const map = await ownedMap(campaignId, body.mapId);

        if (map instanceof NextResponse) return map;

        const { applied } = await restOnMap(access, map, body);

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

        const journey = await enterNestedMap(access, marker, body);

        publishWorldChanged(campaignId, journey.mapId, journey.change);

        return answer(journey);
    });
}

export function exitHandler(req: Request, campaignId: string) {
    return withDM(campaignId, 'world exit', async (access) => {
        const body = await parseBody(exitSchema, req);

        if (body instanceof NextResponse) return body;

        const map = await ownedMap(campaignId, body.mapId);

        if (map instanceof NextResponse) return map;

        const journey = await exitToParentMap(access, map, body);

        publishWorldChanged(campaignId, journey.mapId, journey.change);

        return answer(journey);
    });
}

export async function logHandler(campaignId: string) {
    return withAccess(campaignId, 'world travel log', async (access) => {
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
    });
}
