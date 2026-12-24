import { campaignPost } from '@/lib/api/client';
import { systemPath } from '@/lib/api/system';
import type { PendingSettleResult } from '@/systems/wfrp/rules/pending-settle';

export const postPendingSettle = (campaignId: string, characterId: string) =>
    campaignPost<PendingSettleResult>(
        campaignId,
        systemPath.character(characterId, 'pending.settle'),
        {}
    );
