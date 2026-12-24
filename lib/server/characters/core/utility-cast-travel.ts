import type { Prisma } from '@prisma/client';

import { API_ERRORS } from '@/lib/constants/api-errors';
import type { UtilityCastInput } from '@/lib/schemas/out-of-combat';
import type { CharacterGate } from '@/lib/server/characters/access';
import { assertNotInActiveBattle } from '@/lib/server/characters/battle-lock';
import { ContentError } from '@/lib/server/content/errors';
import { afterContentCommit } from '@/lib/server/content/write-context';
import { knownDestination } from '@/lib/server/world/travel-destinations';
import {
    activePlayerHeroes,
    commitTravel,
    readPositions,
} from '@/lib/server/world/travel-store';
import { isOnHiddenLayer } from '@/lib/server/world/visible-markers';
import type { WorldChange } from '@/lib/server/world/world-change';
import { publishWorldChanged } from '@/lib/server/world/world-events';
import { worldTravelOf } from '@/lib/utils/spells/model/execution';
import type { SpellDefinition } from '@/lib/utils/spells/model/schema';
import { planArrival } from '@/lib/utils/world/travel';

export type PreparedTravel = NonNullable<
    Awaited<ReturnType<typeof prepareSpellTravel>>
>;

export async function prepareSpellTravel(
    { access, character }: CharacterGate,
    def: Pick<SpellDefinition, 'effects'>,
    travel: UtilityCastInput['travel']
) {
    const effect = worldTravelOf(def);

    if (!effect) return undefined;

    if (!travel)
        throw new ContentError(API_ERRORS.OOC_CAST_TRAVEL_REQUIRED, 422);

    const { campaignId } = character;

    const target = await knownDestination(
        campaignId,
        character.id,
        { userId: access.userId, isDM: access.isDM },
        travel.markerId
    );

    if (!target)
        throw new ContentError(API_ERRORS.OOC_CAST_BAD_DESTINATION, 422);

    const companionIds = [...new Set(travel.companionIds ?? [])].filter(
        (id) => id !== character.id
    );

    if (companionIds.length > effect.companions)
        throw new ContentError(API_ERRORS.OOC_CAST_BAD_TARGETS, 422);

    const ids = [character.id, ...companionIds];

    const heroes = await activePlayerHeroes(campaignId, { id: { in: ids } });

    if (heroes.length !== ids.length)
        throw new ContentError(API_ERRORS.OOC_CAST_BAD_TARGETS, 422);

    const positions = await readPositions(ids);

    const home = positions.get(character.id);

    if (
        home &&
        companionIds.some((id) => {
            const at = positions.get(id);

            return at && at.mapId !== home.mapId;
        })
    )
        throw new ContentError(API_ERRORS.OOC_CAST_BAD_TARGETS, 422);

    await assertNotInActiveBattle(campaignId, ids);

    const { layerId, ...arrival } = target;

    const secret =
        access.isDM &&
        (await isOnHiddenLayer(campaignId, character.controlledBy, {
            mapId: target.dest.id,
            layerId,
        }));

    return { campaignId, ids, positions, ...arrival, secret };
}

export const travelLogOf = ({ dest, marker, ids, secret }: PreparedTravel) => ({
    mapId: dest.id,
    markerName: marker.name,
    companions: ids.length - 1,
    ...(secret && { secret }),
});

export const commitSpellTravel = (
    { campaignId, ids, positions, dest, marker }: PreparedTravel,
    userId: string,
    tx: Prisma.TransactionClient
) =>
    commitTravel(
        {
            campaignId,
            userId,
            dest,
            plan: planArrival(ids, { x: marker.x, y: marker.y }),
            positions,
            rest: 'none',
            toMarkerId: marker.id,
            kind: 'teleport',
        },
        tx
    );

export const announceSpellTravel = (
    { campaignId, dest }: PreparedTravel,
    change: WorldChange
) =>
    afterContentCommit(() => publishWorldChanged(campaignId, dest.id, change));
