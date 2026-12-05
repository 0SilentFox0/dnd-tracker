import 'server-only';
import { isDemoCopy } from '@/lib/constants/campaigns';
import { prisma } from '@/lib/db';
import { checklistKey } from '@/lib/onboarding/flag-keys';
import { checklistProgress, checklistState } from '@/lib/onboarding/progress';
import { readOnboardingSnapshot } from '@/lib/server/onboarding/facts';
import type { CampaignOnboardingResponse } from '@/types/onboarding';

export async function readDemoCopyFlag(campaignId: string) {
    const row = await prisma.campaign.findUnique({
        where: { id: campaignId },
        select: { demoOwnerId: true },
    });

    return !!row && isDemoCopy(row);
}

/** Caller has already checked campaign membership. */
export async function readCampaignOnboarding(
    campaignId: string,
    userId: string,
    isDM: boolean
): Promise<CampaignOnboardingResponse> {
    const [{ facts, checklistFlag }, demoCopy] = await Promise.all([
        readOnboardingSnapshot(campaignId, userId, isDM),
        readDemoCopyFlag(campaignId),
    ]);

    const progress = checklistProgress(facts, campaignId, { demoCopy });

    const now = new Date();

    let flag = checklistFlag ?? undefined;

    if (progress.allRequiredDone && flag === undefined) {
        flag = now.toISOString();
        // skipDuplicates: a parallel request may already have set the date, then keep it
        await prisma.userOnboardingFlag.createMany({
            data: { userId, key: checklistKey(campaignId), value: flag },
            skipDuplicates: true,
        });
    }

    return {
        role: facts.role,
        state: checklistState(flag, progress.allRequiredDone, now),
        steps: progress.steps,
        requiredDone: progress.requiredDone,
        requiredTotal: progress.requiredTotal,
    };
}
