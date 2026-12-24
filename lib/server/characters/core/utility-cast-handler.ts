import { CampaignRole } from '@/lib/constants/campaigns';
import { prisma } from '@/lib/db';
import type { UtilityCastInput } from '@/lib/schemas/out-of-combat';
import type { CharacterGate } from '@/lib/server/characters/access';
import { commitUtilityCast } from '@/lib/server/characters/core/utility-cast-commit';
import { planUtilityCast } from '@/lib/server/characters/core/utility-cast-plan';
import { announceSpellTravel } from '@/lib/server/characters/core/utility-cast-travel';
import { notifyPlayers } from '@/lib/server/notifications/notify';
import { notificationHref } from '@/lib/utils/notifications/href';

export async function castUtilityFor(
    gate: CharacterGate,
    body: UtilityCastInput
) {
    const plan = await planUtilityCast(gate, body);

    const { result, moved } = await prisma.$transaction((tx) =>
        commitUtilityCast(tx, plan)
    );

    if (plan.arrival && moved) announceSpellTravel(plan.arrival, moved);

    if (plan.requestId) await askDms(gate, plan.requestId);

    return result;
}

async function askDms(
    { access, character: { campaignId } }: CharacterGate,
    requestId: string
): Promise<void> {
    const userIds = access.campaign.members
        .filter((m) => m.role === CampaignRole.DM && m.userId !== access.userId)
        .map((m) => m.userId);

    if (userIds.length === 0) return;

    await notifyPlayers({
        campaignId,
        userIds,
        items: [
            {
                type: 'dmRequest',
                refId: requestId,
                href: notificationHref(campaignId, 'dmRequest', requestId),
            },
        ],
    });
}
