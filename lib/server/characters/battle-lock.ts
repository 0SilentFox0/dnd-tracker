import 'server-only';
import type { Prisma } from '@prisma/client';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { BattleStatus, ParticipantSourceType } from '@/lib/constants/battle';
import { prisma } from '@/lib/db';
import { ContentError } from '@/lib/server/content/errors';

type BattleLockDb = Pick<Prisma.TransactionClient, 'battleParticipant'>;

/** 409 when any hero is a participant (on the map or in reserve) of an active battle: a write after the battle would overwrite edits. */
async function inActiveBattle(
    db: BattleLockDb,
    campaignId: string,
    characterIds: string[]
) {
    const found = await db.battleParticipant.findFirst({
        where: {
            sourceType: ParticipantSourceType.CHARACTER,
            sourceId: { in: characterIds },
            battle: { campaignId, status: BattleStatus.ACTIVE },
        },
        select: { id: true },
    });

    return !!found;
}

export async function assertNotInActiveBattle(
    campaignId: string,
    characterIds: string[],
    message: string = API_ERRORS.CHARACTER_IN_BATTLE,
    db: BattleLockDb = prisma
): Promise<void> {
    if (await inActiveBattle(db, campaignId, characterIds))
        throw new ContentError(message, 409);
}
