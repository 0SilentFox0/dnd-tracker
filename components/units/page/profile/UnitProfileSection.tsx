'use client';

import type { UseQueryResult } from '@tanstack/react-query';

import { UnitProfileLoader, useUnitProfileLabels } from './UnitProfileLoader';

import { ProfileSections } from '@/components/rich-page/profile/ProfileSections';
import { UNIT_PROFILE_GALLERY_MAX } from '@/lib/constants/content/unit-profile';
import type { UnitProfileResponse } from '@/types/content/unit-profile';

export function UnitProfileSection({
    campaignId,
    unitId,
    query,
}: {
    campaignId: string;
    unitId: string;
    query: UseQueryResult<UnitProfileResponse>;
}) {
    const labels = useUnitProfileLabels();

    return (
        <UnitProfileLoader
            campaignId={campaignId}
            unitId={unitId}
            query={query}
        >
            {(state) => (
                <ProfileSections
                    campaignId={campaignId}
                    state={state}
                    labels={labels}
                    galleryMax={UNIT_PROFILE_GALLERY_MAX}
                />
            )}
        </UnitProfileLoader>
    );
}
