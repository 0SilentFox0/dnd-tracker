'use client';

import { ProfileFieldsEditor } from '@/components/rich-page/profile/ProfileFieldsEditor';
import {
    UnitProfileLoader,
    useUnitProfileLabels,
} from '@/components/units/page/profile/UnitProfileLoader';
import { UNIT_PROFILE_GALLERY_MAX } from '@/lib/constants/content/unit-profile';
import { useUnitProfile } from '@/lib/hooks/units';

export function UnitProfileEditor({
    campaignId,
    unitId,
}: {
    campaignId: string;
    unitId: string;
}) {
    const labels = useUnitProfileLabels();

    const query = useUnitProfile(campaignId, unitId);

    return (
        <UnitProfileLoader
            campaignId={campaignId}
            unitId={unitId}
            query={query}
        >
            {(state) => (
                <ProfileFieldsEditor
                    campaignId={campaignId}
                    state={state}
                    labels={labels}
                    galleryMax={UNIT_PROFILE_GALLERY_MAX}
                />
            )}
        </UnitProfileLoader>
    );
}
