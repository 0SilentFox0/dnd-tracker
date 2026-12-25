'use client';

import { useCrudMutation } from '@/lib/hooks/common';
import { characterKeys } from '@/lib/hooks/systems-kit';
import { postHitDie } from '@/systems/d20/api/rest';

export function useSpendHitDie(campaignId: string, characterId: string) {
    return useCrudMutation({
        mutationFn: (classId: string) =>
            postHitDie(campaignId, characterId, classId),
        invalidateKeys: [
            characterKeys.sheet(campaignId, characterId),
            characterKeys.lists(campaignId),
            characterKeys.log(campaignId, characterId),
        ],
    });
}
