'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import type { UseQueryResult } from '@tanstack/react-query';

import { ProfileLoader } from '@/components/rich-page/profile/ProfileLoader';
import type {
    ProfileLabels,
    ProfileState,
} from '@/components/rich-page/profile/types';
import { useSpellProfileDraft } from '@/lib/hooks/spells';
import type {
    SpellProfileResponse,
    SpellProfileValues,
} from '@/types/content/spell-profile';

export type SpellProfileState = ProfileState<SpellProfileValues>;

export function useSpellProfileLabels(): ProfileLabels {
    const t = useTranslations('spellEditor.profile');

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

export function SpellProfileLoader({
    campaignId,
    spellId,
    query,
    children,
}: {
    campaignId: string;
    spellId: string;
    query: UseQueryResult<SpellProfileResponse>;
    children: (state: SpellProfileState) => ReactNode;
}) {
    const useDraft = (response: Parameters<typeof useSpellProfileDraft>[0]['response']) =>
        useSpellProfileDraft({ campaignId, spellId, response });

    const t = useTranslations('spellEditor.profile');

    return (
        <ProfileLoader
            campaignId={campaignId}
            imageTarget="spellProfile"
            query={query}
            loadingLabel={t('loading')}
            useDraft={useDraft}
        >
            {children}
        </ProfileLoader>
    );
}
