'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { useQueryClient } from '@tanstack/react-query';

import { unitKeys } from './keys';

import { getUnitProfile, saveUnitProfile } from '@/lib/api/unit-profile';
import { LOCATION_AUTOSAVE_MS } from '@/lib/constants/world';
import { useVersionedDraft } from '@/lib/hooks/common/useVersionedDraft';
import type {
    UnitProfileResponse,
    UnitProfileValues,
} from '@/types/unit-profile';

const pick = ({ profile }: UnitProfileResponse): UnitProfileValues => ({
    lore: profile.lore,
    facts: profile.facts,
    gallery: profile.gallery,
});

export function useUnitProfileDraft({
    campaignId,
    unitId,
    response,
}: {
    campaignId: string;
    unitId: string;
    response: UnitProfileResponse;
}) {
    const queryClient = useQueryClient();

    const t = useTranslations('world.location.draft');

    const io = useMemo(() => {
        const setCache = (r: UnitProfileResponse) =>
            queryClient.setQueryData(unitKeys.profile(campaignId, unitId), r);

        return {
            write: (
                patch: Partial<UnitProfileValues> & { expectedVersion: number }
            ) => saveUnitProfile(campaignId, unitId, patch),
            read: () => getUnitProfile(campaignId, unitId),
            valuesOf: pick,
            versionOf: (r: UnitProfileResponse) => r.profile.version,
            onSaved: setCache,
            onReloaded: setCache,
        };
    }, [campaignId, unitId, queryClient]);

    return useVersionedDraft<UnitProfileValues, UnitProfileResponse>({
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
