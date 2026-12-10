'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { useQueryClient } from '@tanstack/react-query';

import { spellKeys } from './keys';

import { getSpellProfile, saveSpellProfile } from '@/lib/api/spell-profile';
import { LOCATION_AUTOSAVE_MS } from '@/lib/constants/world';
import { useVersionedDraft } from '@/lib/hooks/common/useVersionedDraft';
import type {
    SpellProfileResponse,
    SpellProfileValues,
} from '@/types/spell-profile';

const pick = ({ profile }: SpellProfileResponse): SpellProfileValues => ({
    lore: profile.lore,
    facts: profile.facts,
    gallery: profile.gallery,
});

export function useSpellProfileDraft({
    campaignId,
    spellId,
    response,
}: {
    campaignId: string;
    spellId: string;
    response: SpellProfileResponse;
}) {
    const queryClient = useQueryClient();

    const t = useTranslations('richPage.draft');

    const io = useMemo(() => {
        const setCache = (r: SpellProfileResponse) =>
            queryClient.setQueryData(spellKeys.profile(campaignId, spellId), r);

        return {
            write: (
                patch: Partial<SpellProfileValues> & { expectedVersion: number }
            ) => saveSpellProfile(campaignId, spellId, patch),
            read: () => getSpellProfile(campaignId, spellId),
            valuesOf: pick,
            versionOf: (r: SpellProfileResponse) => r.profile.version,
            onSaved: setCache,
            onReloaded: setCache,
        };
    }, [campaignId, spellId, queryClient]);

    return useVersionedDraft<SpellProfileValues, SpellProfileResponse>({
        initial: {
            values: pick(response),
            version: response.profile.version,
            readOnly: !response.canEdit,
        },
        io,
        autosaveMs: LOCATION_AUTOSAVE_MS,
        text: { notSaved: t('notSaved'), reloadFailed: t('reloadFailed') },
    });
}
