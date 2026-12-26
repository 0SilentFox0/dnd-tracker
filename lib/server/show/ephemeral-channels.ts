import 'server-only';
import { CampaignRole } from '@/lib/constants/campaign/campaigns';
import { prisma } from '@/lib/db';
import { notifyChannelName, showChannelName } from '@/lib/pusher/channels';
import { activePlayerHeroes } from '@/lib/server/world/travel/store';

const TTL_MS = 10_000;

const MAX_ENTRIES = 500;

const known = new Map<string, { channels: string[]; until: number }>();

interface ShownRow {
    id: string | null;
    audience: string[] | null;
    curtain: boolean;
}

/** Ink follows its slide: the whole show channel only for a slide everybody is shown, else the DMs and the audience one by one */
async function recipients(
    campaignId: string,
    slideId: string
): Promise<string[]> {
    const [shown] = await prisma.$queryRaw<ShownRow[]>`
        SELECT slide->>'id' AS id, slide->'audience' AS audience, curtain
        FROM campaign_shows WHERE "campaignId" = ${campaignId}`;

    const open = !!shown && shown.id === slideId && !shown.curtain;

    if (open && !shown.audience) return [showChannelName(campaignId)];

    const [dms, heroes] = await Promise.all([
        prisma.campaignMember.findMany({
            where: { campaignId, role: CampaignRole.DM },
            select: { userId: true },
        }),
        open && shown.audience?.length
            ? activePlayerHeroes(campaignId, { id: { in: shown.audience } })
            : [],
    ]);

    const users = new Set([
        ...dms.map((m) => m.userId),
        ...heroes.map((h) => h.controlledBy),
    ]);

    return [...users].map(notifyChannelName);
}

export async function ephemeralChannels(
    campaignId: string,
    slideId: string
): Promise<string[]> {
    const key = `${campaignId}:${slideId}`;

    const hit = known.get(key);

    if (hit && Date.now() < hit.until) return hit.channels;

    const channels = await recipients(campaignId, slideId);

    if (known.size >= MAX_ENTRIES) known.clear();

    known.set(key, { channels, until: Date.now() + TTL_MS });

    return channels;
}
