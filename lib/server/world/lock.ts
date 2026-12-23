import type { Prisma } from '@prisma/client';

import 'server-only';
import { lockCharacters } from '@/lib/server/characters/lock';

type Tx = Prisma.TransactionClient;

export const lockWorldMap = (tx: Tx, mapId: string) =>
    tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`world-map:${mapId}`}))`;

/**
 * Rows a journey depends on, in the order every world write keeps: campaign (taken by the caller),
 * heroes, map, marker. Deleting a map goes down the same way: map, marker, positions.
 */
export async function lockJourney(
    tx: Tx,
    args: { characterIds: string[]; mapId: string; markerId: string | null }
): Promise<{ map: boolean; marker: boolean }> {
    await lockCharacters(tx, args.characterIds);

    const maps = await tx.$queryRaw<
        unknown[]
    >`SELECT id FROM world_maps WHERE id = ${args.mapId} FOR KEY SHARE`;

    const markers = args.markerId
        ? await tx.$queryRaw<
              unknown[]
          >`SELECT id FROM world_markers WHERE id = ${args.markerId} FOR KEY SHARE`
        : [];

    return { map: maps.length > 0, marker: markers.length > 0 };
}

/** Holds the session row, so it cannot be deleted before the log entry that refers to it is in. */
export async function lockActiveSession(
    tx: Tx,
    campaignId: string
): Promise<string | null> {
    const rows = await tx.$queryRaw<
        { id: string }[]
    >`SELECT id FROM world_sessions WHERE "campaignId" = ${campaignId} AND "endedAt" IS NULL FOR KEY SHARE`;

    return rows[0]?.id ?? null;
}
