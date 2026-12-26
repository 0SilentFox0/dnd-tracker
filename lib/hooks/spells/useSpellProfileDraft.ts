'use client';

import { useMemo } from 'react';

import { spellKeys } from './keys';

import { getSpellProfile, saveSpellProfile } from '@/lib/api/spell-profile';
import { useProfileDraft } from '@/lib/hooks/common/useProfileDraft';
import type { SpellProfileResponse } from '@/types/spell-profile';

export function useSpellProfileDraft({
    campaignId,
    spellId,
    response,
}: {
    campaignId: string;
    spellId: string;
    response: SpellProfileResponse;
}) {
    const api = useMemo(
        () => ({
            key: spellKeys.profile(campaignId, spellId),
            read: () => getSpellProfile(campaignId, spellId),
            write: (
                patch: Parameters<typeof saveSpellProfile>[2]
            ) => saveSpellProfile(campaignId, spellId, patch),
        }),
        [campaignId, spellId]
    );

    return useProfileDraft({ response, api });
}
