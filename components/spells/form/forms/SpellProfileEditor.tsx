'use client';

import { ProfileFieldsEditor } from '@/components/rich-page/profile/ProfileFieldsEditor';
import {
    SpellProfileLoader,
    useSpellProfileLabels,
} from '@/components/spells/page/profile/SpellProfileLoader';
import { SPELL_PROFILE_GALLERY_MAX } from '@/lib/constants/spells/profile';
import { useSpellProfile } from '@/lib/hooks/spells';

export function SpellProfileEditor({
    campaignId,
    spellId,
}: {
    campaignId: string;
    spellId: string;
}) {
    const labels = useSpellProfileLabels();

    const query = useSpellProfile(campaignId, spellId);

    return (
        <SpellProfileLoader
            campaignId={campaignId}
            spellId={spellId}
            query={query}
        >
            {(state) => (
                <ProfileFieldsEditor
                    campaignId={campaignId}
                    state={state}
                    labels={labels}
                    galleryMax={SPELL_PROFILE_GALLERY_MAX}
                />
            )}
        </SpellProfileLoader>
    );
}
