import {
    restMinutesOf,
    tickGameClock,
} from '@/lib/server/campaigns/game-clock';
import { restParty } from '@/lib/server/characters/core/rest-handler';
import type { CampaignAccessResult } from '@/lib/utils/api/api-auth';
import { restKindsOf } from '@/lib/utils/rules/rest-kinds';
import type { TravelRest } from '@/types/campaign/world';

export async function applyWorldRest(
    access: CampaignAccessResult,
    kind: TravelRest,
    characterIds: string[]
): Promise<{ applied: boolean }> {
    if (kind === 'none') return { applied: false };

    const { rules } = access.campaign;

    if (
        !rules.outOfCombat.persistResources ||
        !restKindsOf(rules).kinds.includes(kind)
    ) {
        await tickGameClock(
            access.campaign.id,
            restMinutesOf(kind),
            rules
        );

        return { applied: false };
    }

    await restParty(access, { kind, characterIds });

    return { applied: true };
}
