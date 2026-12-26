'use client';

import { useMemo } from 'react';

import { unitKeys } from './keys';

import { getUnitProfile, saveUnitProfile } from '@/lib/api/unit-profile';
import { useProfileDraft } from '@/lib/hooks/common/useProfileDraft';
import type { UnitProfileResponse } from '@/types/unit-profile';

export function useUnitProfileDraft({
    campaignId,
    unitId,
    response,
}: {
    campaignId: string;
    unitId: string;
    response: UnitProfileResponse;
}) {
    const api = useMemo(
        () => ({
            key: unitKeys.profile(campaignId, unitId),
            read: () => getUnitProfile(campaignId, unitId),
            write: (
                patch: Parameters<typeof saveUnitProfile>[2]
            ) => saveUnitProfile(campaignId, unitId, patch),
        }),
        [campaignId, unitId]
    );

    return useProfileDraft({ response, api });
}
