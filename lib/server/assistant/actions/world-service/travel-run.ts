import type { TargetRef } from '../../types';
import { WorldOperation } from './inputs';
import { requireOwnedMap, requireOwnedMarker } from './state-common';

import 'server-only';
import {
    enterSchema,
    exitSchema,
    restWorldSchema,
    travelSchema,
} from '@/lib/schemas/campaign/world';
import {
    enterNestedMap,
    exitToParentMap,
    type Journey,
    restOnMap,
    travelOnMap,
} from '@/lib/server/world/travel/journeys';
import type { CampaignAccessResult } from '@/lib/utils/api/api-auth';

type TravelResult = {
    data: unknown;
    affected: TargetRef[];
    mapId: string | null;
};

const heroTargets = (heroes: Journey['heroes']): TargetRef[] =>
    heroes.map((h) => ({ domain: 'character', id: h.id, name: h.name }));

const outcome = ({ heroes, positions, mapId }: Journey): TravelResult => ({
    data: { ok: true, positions },
    affected: heroTargets(heroes),
    mapId,
});

const TRAVEL_RUNNERS: Partial<
    Record<
        WorldOperation,
        (access: CampaignAccessResult, input: unknown) => Promise<TravelResult>
    >
> = {
    rest: async (access, input) => {
        const body = restWorldSchema.parse(input);

        const map = await requireOwnedMap(access.campaign.id, body.mapId);

        const { heroes, applied } = await restOnMap(access, map, body);

        return {
            data: { ok: true, applied },
            affected: heroTargets(heroes),
            mapId: applied ? map.id : null,
        };
    },
    travel: async (access, input) => {
        const body = travelSchema.parse(input);

        const map = await requireOwnedMap(access.campaign.id, body.mapId);

        return outcome(await travelOnMap(access, map, body));
    },
    enter: async (access, input) => {
        const body = enterSchema.parse(input);

        const marker = await requireOwnedMarker(
            access.campaign.id,
            body.markerId
        );

        return outcome(await enterNestedMap(access, marker, body));
    },
    exit: async (access, input) => {
        const body = exitSchema.parse(input);

        const map = await requireOwnedMap(access.campaign.id, body.mapId);

        return outcome(await exitToParentMap(access, map, body));
    },
};

export async function runTravelOperation(
    access: CampaignAccessResult,
    operation: WorldOperation,
    input: unknown
): Promise<TravelResult> {
    const run = TRAVEL_RUNNERS[operation];

    if (!run) throw new Error(`Unsupported world operation: ${operation}`);

    return run(access, input);
}
