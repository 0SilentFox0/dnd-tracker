'use client';

import { useCrudMutation, useOptionalNotify } from '@/lib/hooks/common';
import { characterKeys, characterWriteKeys } from '@/lib/hooks/systems-kit';

/** An operation on one hero that changes the sheet and leaves a log row */
export function useSheetMutation<B, R>(
    campaignId: string,
    characterId: string,
    failed: string,
    post: (campaignId: string, characterId: string, body: B) => Promise<R>
) {
    const notify = useOptionalNotify();

    return useCrudMutation({
        mutationFn: (body: B) => post(campaignId, characterId, body),
        invalidateKeys: [
            characterKeys.detail(campaignId, characterId),
            characterKeys.sheet(campaignId, characterId),
            characterKeys.log(campaignId, characterId),
            ...characterWriteKeys(campaignId),
        ],
        onError: (error) => notify(error.message || failed),
    });
}
