import type { Prisma } from '@prisma/client';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { CharacterStatus, CharacterType } from '@/lib/constants/characters';
import { prisma } from '@/lib/db';
import { ContentError } from '@/lib/server/content/errors';
import { withCampaignRuntimeWrite } from '@/lib/server/content/write';
import { lockActiveSession, lockJourney } from '@/lib/server/world/lock';
import { listWorldMaps } from '@/lib/server/world/map-store';
import { journeyChange, type WorldChange } from '@/lib/server/world/world-change';
import {
    dedupePoint,
    type HeroPos,
    type TravelPlan,
} from '@/lib/utils/world/travel';
import {
    type RevealShape,
    toTravelKind,
    type TravelKind,
    type TravelRest,
    type WorldHero,
    type WorldTravelEntry,
} from '@/types/world';

type Tx = Prisma.TransactionClient;

type HeroRow = { id: string; name: string; avatar: string | null };

export const activePlayerHeroes = (
    campaignId: string,
    where: { id?: { in: string[] }; controlledBy?: string } = {}
) =>
    prisma.character.findMany({
        where: {
            campaignId,
            type: CharacterType.PLAYER,
            status: CharacterStatus.ACTIVE,
            ...where,
        },
        select: { id: true, name: true, avatar: true, controlledBy: true },
    });

export async function readPositions(
    characterIds: string[]
): Promise<Map<string, HeroPos>> {
    const rows = await prisma.worldPosition.findMany({
        where: { characterId: { in: characterIds } },
    });

    return new Map(
        rows.map((r) => [
            r.characterId,
            { characterId: r.characterId, mapId: r.mapId, x: r.x, y: r.y },
        ])
    );
}

export const toDmHeroes = (
    heroes: HeroRow[],
    at: (id: string) => { mapId: string; x: number; y: number } | undefined
): WorldHero[] =>
    heroes.flatMap((h) => {
        const pos = at(h.id);

        return pos
            ? [
                  {
                      id: h.id,
                      name: h.name,
                      avatar: h.avatar,
                      mapId: pos.mapId,
                      x: pos.x,
                      y: pos.y,
                      own: true,
                  },
              ]
            : [];
    });

export async function listHeroesOnMap(
    campaignId: string,
    mapId: string
): Promise<WorldHero[]> {
    const positions = await prisma.worldPosition.findMany({
        where: { campaignId, mapId },
    });

    if (positions.length === 0) return [];

    const heroes = await activePlayerHeroes(campaignId, {
        id: { in: positions.map((p) => p.characterId) },
    });

    const byId = new Map(positions.map((p) => [p.characterId, p]));

    return toDmHeroes(heroes, (id) => byId.get(id));
}

export type DestMap = {
    id: string;
    revealRadius: number;
    width: number;
    height: number;
};

type JourneyArgs = {
    campaignId: string;
    userId: string;
    dest: DestMap;
    plan: TravelPlan;
    positions: Map<string, HeroPos>;
    rest: TravelRest;
    toMarkerId: string | null;
    kind: TravelKind;
};

async function writeTravel(tx: Tx, args: JourneyArgs): Promise<WorldChange> {
    const { campaignId, dest, plan } = args;

    const characterIds = plan.moves.map((m) => m.characterId);

    const held = await lockJourney(tx, {
        characterIds,
        mapId: dest.id,
        markerId: args.toMarkerId,
    });

    if (!held.map) throw new ContentError(API_ERRORS.WORLD_MAP_NOT_FOUND, 404);

    const existing = await tx.worldReveal.findMany({
        where: { mapId: dest.id, characterId: { in: characterIds } },
        select: { id: true, characterId: true, shape: true },
    });

    const shapesOf = (characterId: string) =>
        existing
            .filter((r) => r.characterId === characterId)
            .map((r) => r.shape as RevealShape);

    const aspect = dest.width / dest.height;

    const reveals = plan.reveals.filter(
        (r) =>
            r.shape.t !== 'p' ||
            !dedupePoint(
                shapesOf(r.characterId),
                { x: r.shape.x, y: r.shape.y },
                aspect
            )
    );

    const first = plan.moves[0];

    const from = first ? args.positions.get(first.characterId) : null;

    for (const { characterId, to } of plan.moves)
        await tx.worldPosition.upsert({
            where: { characterId },
            create: { characterId, campaignId, mapId: dest.id, ...to },
            update: { mapId: dest.id, ...to },
        });

    await tx.worldReveal.createMany({
        data: reveals.map((r) => ({
            mapId: dest.id,
            characterId: r.characterId,
            shape: r.shape,
        })),
    });

    await tx.worldTravelLog.create({
        data: {
            campaignId,
            mapId: dest.id,
            characterIds,
            from: from
                ? { mapId: from.mapId, x: from.x, y: from.y }
                : undefined,
            to: { mapId: dest.id, x: first.to.x, y: first.to.y },
            toMarkerId: held.marker ? args.toMarkerId : null,
            rest: args.rest,
            kind: args.kind,
            byUserId: args.userId,
            sessionId: await lockActiveSession(tx, campaignId),
        },
    });

    return journeyChange({
        mapId: dest.id,
        travelled: characterIds,
        from: args.positions,
        known: new Set(existing.map((r) => r.id)),
    });
}

const JOURNEY_LOCK = { lock: 'no-key-update' } as const;

/** The transaction of a journey: everything `run` does through `prisma` commits or rolls back together. */
export const runJourney = <T>(
    campaignId: string,
    run: (tx: Tx) => Promise<T>
): Promise<T> => withCampaignRuntimeWrite(campaignId, run, JOURNEY_LOCK);

/** Returns what to announce. `tx` is for a caller that holds its own transaction outside `runJourney`. */
export const commitTravel = (
    args: JourneyArgs,
    tx?: Tx
): Promise<WorldChange> =>
    tx
        ? writeTravel(tx, args)
        : runJourney(args.campaignId, (own) => writeTravel(own, args));

export async function writeRestLog(args: {
    campaignId: string;
    userId: string;
    mapId: string;
    kind: Exclude<TravelRest, 'none'>;
    characterIds: string[];
    at: { x: number; y: number };
}): Promise<void> {
    const { campaignId, mapId, at } = args;

    await runJourney(campaignId, async (tx) => {
        await tx.worldTravelLog.create({
            data: {
                campaignId,
                mapId,
                characterIds: args.characterIds,
                from: { mapId, ...at },
                to: { mapId, ...at },
                toMarkerId: null,
                rest: args.kind,
                kind: 'rest',
                byUserId: args.userId,
                sessionId: await lockActiveSession(tx, campaignId),
            },
        });
    });
}

export async function readTravelLog(
    campaignId: string,
    limit: number,
    heroIds?: string[]
): Promise<WorldTravelEntry[]> {
    const rows = await prisma.worldTravelLog.findMany({
        where: {
            campaignId,
            ...(heroIds ? { characterIds: { hasSome: heroIds } } : {}),
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
    });

    if (rows.length === 0) return [];

    const allowed = heroIds ? new Set(heroIds) : null;

    const characterIds = [
        ...new Set(
            rows
                .flatMap((r) => r.characterIds)
                .filter((id) => !allowed || allowed.has(id))
        ),
    ];

    const markerIds = [
        ...new Set(rows.flatMap((r) => (r.toMarkerId ? [r.toMarkerId] : []))),
    ];

    const [characters, markers, maps] = await Promise.all([
        prisma.character.findMany({
            where: { id: { in: characterIds } },
            select: { id: true, name: true },
        }),
        prisma.worldMarker.findMany({
            where: { id: { in: markerIds } },
            select: { id: true, name: true },
        }),
        listWorldMaps(campaignId),
    ]);

    const names = new Map(characters.map((c) => [c.id, c.name]));

    const markerNames = new Map(markers.map((m) => [m.id, m.name]));

    const mapNames = new Map(maps.map((m) => [m.id, m.name]));

    return rows.map((r) => ({
        id: r.id,
        mapId: r.mapId,
        mapName: mapNames.get(r.mapId) ?? '',
        heroes: r.characterIds.flatMap((id) =>
            names.has(id) && (!allowed || allowed.has(id))
                ? [{ id, name: names.get(id) as string }]
                : []
        ),
        from: heroIds ? null : (r.from as WorldTravelEntry['from']),
        to: r.to as WorldTravelEntry['to'],
        toMarkerName: r.toMarkerId
            ? (markerNames.get(r.toMarkerId) ?? null)
            : null,
        rest: r.rest as TravelRest,
        kind: toTravelKind(r.kind),
        createdAt: r.createdAt.toISOString(),
    }));
}
