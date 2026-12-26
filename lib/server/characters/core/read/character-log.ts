import { NextResponse } from 'next/server';

import { CHARACTER_LOG_PAGE_SIZE } from '@/lib/constants/characters/log';
import { prisma } from '@/lib/db';
import { requireCharacterRow } from '@/lib/server/characters/access';
import { PUBLIC_USER_SELECT } from '@/lib/server/users/db-user';
import { seenPlaces } from '@/lib/server/world/map/visible-markers';
import type { Actor } from '@/lib/utils/api/access/actor';
import {
    logDataForPlayer,
    unmarkedPlace,
} from '@/lib/utils/characters/resources/log-for-player';
import type { CharacterLogEntry } from '@/types/characters/operations';

export async function readCharacterLog(
    campaignId: string,
    characterId: string,
    cursor: string | null,
    actor?: Actor
): Promise<NextResponse> {
    const gate = await requireCharacterRow(campaignId, characterId, { actor });

    if (gate instanceof NextResponse) return gate;

    const rows = await prisma.characterLog.findMany({
        where: { characterId },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: CHARACTER_LOG_PAGE_SIZE + 1,
        ...(cursor && { cursor: { id: cursor }, skip: 1 }),
    });

    const page = rows.slice(0, CHARACTER_LOG_PAGE_SIZE);

    const actorIds = [
        ...new Set(page.flatMap((r) => (r.actorUserId ? [r.actorUserId] : []))),
    ];

    const users =
        actorIds.length > 0
            ? await prisma.user.findMany({
                  where: { id: { in: actorIds } },
                  select: PUBLIC_USER_SELECT,
              })
            : [];

    const nameOf = new Map(users.map((u) => [u.id, u.displayName]));

    const { isDM, userId } = gate.access;

    const dataOf = (r: (typeof page)[number]) =>
        r.data as Record<string, unknown>;

    const seesPlace = await seenPlaces(
        campaignId,
        userId,
        isDM ? [] : page.flatMap((r) => unmarkedPlace(dataOf(r)) ?? [])
    );

    const entries = page.map((r): CharacterLogEntry => {
        const data = dataOf(r);

        return {
            id: r.id,
            kind: r.kind as CharacterLogEntry['kind'],
            data: isDM
                ? data
                : logDataForPlayer(data, seesPlace, gate.access.campaign.rules),
            createdAt: r.createdAt.toISOString(),
            actor: r.actorUserId
                ? {
                      id: r.actorUserId,
                      displayName: nameOf.get(r.actorUserId) ?? null,
                  }
                : null,
        };
    });

    return NextResponse.json({
        entries,
        nextCursor:
            rows.length > CHARACTER_LOG_PAGE_SIZE
                ? page[page.length - 1].id
                : null,
    });
}
