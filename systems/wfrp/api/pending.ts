import { campaignPost, systemPath } from '@/lib/api/systems-kit';
import type { PendingSettleResult } from '@/systems/wfrp/rules/pending-settle';

export const postPendingSettle = (campaignId: string, characterId: string) =>
    campaignPost<PendingSettleResult>(
        campaignId,
        systemPath.character(characterId, 'pending.settle'),
        {}
    );
