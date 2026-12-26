import type { Prisma } from '@prisma/client';

import 'server-only';
import { REST_MINUTES } from '@/lib/constants/campaign/game-clock';
import { prisma } from '@/lib/db';
import { GAME_CLOCK_EVENT } from '@/lib/pusher/channels';
import { afterContentCommit } from '@/lib/server/content/write-context';
import { publishToUsers } from '@/lib/server/notifications/publish-to-users';
import type { GameClockEvent } from '@/types/campaign/campaigns';

export async function advanceGameClock(
    db: Pick<Prisma.TransactionClient, 'campaign'>,
    campaignId: string,
    minutes: number
): Promise<number> {
    const { gameMinutes } =
        minutes > 0
            ? await db.campaign.update({
                  where: { id: campaignId },
                  data: { gameMinutes: { increment: minutes } },
                  select: { gameMinutes: true },
              })
            : await db.campaign.findUniqueOrThrow({
                  where: { id: campaignId },
                  select: { gameMinutes: true },
              });

    return gameMinutes;
}

export async function readGameClock(campaignId: string): Promise<number> {
    return advanceGameClock(prisma, campaignId, 0);
}

export async function publishGameClock(
    campaignId: string,
    gameMinutes: number
): Promise<void> {
    const members = await prisma.campaignMember.findMany({
        where: { campaignId },
        select: { userId: true },
    });

    const event: GameClockEvent = { campaignId, gameMinutes };

    afterContentCommit(() =>
        publishToUsers(
            members.map((m) => m.userId),
            GAME_CLOCK_EVENT,
            event,
            { action: 'game clock' }
        )
    );
}

export async function tickGameClock(
    campaignId: string,
    minutes: number
): Promise<number> {
    if (minutes <= 0) return readGameClock(campaignId);

    const gameMinutes = await advanceGameClock(prisma, campaignId, minutes);

    await publishGameClock(campaignId, gameMinutes);

    return gameMinutes;
}

export function restMinutesOf(kind: string): number {
    return kind === 'short' || kind === 'long' ? REST_MINUTES[kind] : 0;
}
