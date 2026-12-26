'use client';

import type { UseQueryResult } from '@tanstack/react-query';

import { SpellProfileLoader, useSpellProfileLabels } from './SpellProfileLoader';

import { ProfileSections } from '@/components/rich-page/profile/ProfileSections';
import { SPELL_PROFILE_GALLERY_MAX } from '@/lib/constants/spells/profile';
import type { SpellProfileResponse } from '@/types/content/spell-profile';

export function SpellProfileSection({
    campaignId,
    spellId,
    query,
}: {
    campaignId: string;
    spellId: string;
    query: UseQueryResult<SpellProfileResponse>;
}) {
    const labels = useSpellProfileLabels();

    return (
        <SpellProfileLoader
            campaignId={campaignId}
            spellId={spellId}
            query={query}
        >
            {(state) => (
                <ProfileSections
                    campaignId={campaignId}
                    state={state}
                    labels={labels}
                    galleryMax={SPELL_PROFILE_GALLERY_MAX}
                />
            )}
        </SpellProfileLoader>
    );
}
