'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import type { UseQueryResult } from '@tanstack/react-query';

import { ProfileLoader } from '@/components/rich-page/profile/ProfileLoader';
import type {
    ProfileLabels,
    ProfileState,
} from '@/components/rich-page/profile/types';
import { useUnitProfileDraft } from '@/lib/hooks/units';
import type {
    UnitProfileResponse,
    UnitProfileValues,
} from '@/types/content/unit-profile';

export type UnitProfileState = ProfileState<UnitProfileValues>;

export function useUnitProfileLabels(): ProfileLabels {
    const t = useTranslations('units.view.profile');

    return {
        lore: t('lore'),
        facts: t('facts'),
        gallery: t('gallery'),
        edit: t('edit'),
        done: t('done'),
        emptyLore: t('emptyLore'),
        emptyFacts: t('emptyFacts'),
        tags: t('tags'),
    };
}

export function UnitProfileLoader({
    campaignId,
    unitId,
    query,
    children,
}: {
    campaignId: string;
    unitId: string;
    query: UseQueryResult<UnitProfileResponse>;
    children: (state: UnitProfileState) => ReactNode;
}) {
    const useDraft = (response: Parameters<typeof useUnitProfileDraft>[0]['response']) =>
        useUnitProfileDraft({ campaignId, unitId, response });

    const t = useTranslations('units.view');

    return (
        <ProfileLoader
            campaignId={campaignId}
            imageTarget="unitProfile"
            query={query}
            loadingLabel={t('loading')}
            useDraft={useDraft}
        >
            {children}
        </ProfileLoader>
    );
}
