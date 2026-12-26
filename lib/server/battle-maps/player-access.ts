import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { BattleStatus } from '@/lib/constants/battle';
import { prisma } from '@/lib/db';
import { errorResponse } from '@/lib/utils/api/response/api-response';

type MapUse = { id: string; mapId: string | null; mapVersion: number | null };

/**
 * Players may read the library map at the version an active battle of the campaign
 * pins (the current one when the pin is null), plus the pinned version of the most
 * recently completed battle so the result screen keeps its walls. Without an explicit
 * version a player gets the pinned one, the DM gets undefined (the caller serves current).
 * `battleIds` = the battles that let the player in.
 */
export async function resolveMapReadVersion(
    campaignId: string,
    mapId: string,
    isDM: boolean,
    version: number | undefined,
    currentVersion: number
): Promise<
    { version: number | undefined; battleIds: string[] } | NextResponse
> {
    if (isDM) return { version, battleIds: [] };

    const [live, lastCompleted] = await Promise.all([
        prisma.battleScene.findMany({
            where: {
                campaignId,
                mapId,
                status: BattleStatus.ACTIVE,
            },
            select: { id: true, mapId: true, mapVersion: true },
        }),
        prisma.battleScene.findFirst({
            where: { campaignId, status: BattleStatus.COMPLETED },
            orderBy: { completedAt: { sort: 'desc', nulls: 'last' } },
            select: { id: true, mapId: true, mapVersion: true },
        }),
    ]);

    const uses: MapUse[] = [...live];

    if (lastCompleted?.mapId === mapId) uses.push(lastCompleted);

    const versionOf = (use: MapUse) => use.mapVersion ?? currentVersion;

    const resolved = version ?? (uses[0] && versionOf(uses[0]));

    const battleIds = uses
        .filter((use) => versionOf(use) === resolved)
        .map((use) => use.id);

    if (resolved === undefined || battleIds.length === 0)
        return errorResponse(API_ERRORS.FORBIDDEN, 403);

    return { version: resolved, battleIds };
}
