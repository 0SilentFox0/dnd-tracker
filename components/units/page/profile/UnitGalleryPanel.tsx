'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { ProfileSectionHeader } from './ProfileSectionHeader';

import { RichPageGallery } from '@/components/rich-page/RichPageGallery';
import type { ImageUploadPort } from '@/components/rich-page/types';
import { UNIT_PROFILE_GALLERY_MAX } from '@/lib/constants/unit-profile';

export function UnitGalleryPanel({
    urls,
    edit,
}: {
    urls: string[];
    edit?: { onChange: (urls: string[]) => void; image: ImageUploadPort };
}) {
    const t = useTranslations('units.view.profile');

    const [editing, setEditing] = useState(false);

    if (!edit && !urls.length) return null;

    return (
        <section className="space-y-3">
            <ProfileSectionHeader
                title={t('gallery')}
                editing={Boolean(edit) && editing}
                onToggle={edit ? () => setEditing((v) => !v) : undefined}
            />
            <RichPageGallery
                bare
                urls={urls}
                max={UNIT_PROFILE_GALLERY_MAX}
                image={editing ? edit?.image : undefined}
                onChange={editing ? edit?.onChange : undefined}
            />
        </section>
    );
}
