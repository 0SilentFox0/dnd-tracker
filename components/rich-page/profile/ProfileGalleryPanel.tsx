'use client';

import { useState } from 'react';

import { RichPageGallery } from '../RichPageGallery';
import { ProfileSectionHeader } from './ProfileSectionHeader';
import type { ProfileEdit, ProfileLabels } from './types';

export function ProfileGalleryPanel({
    urls,
    max,
    labels,
    edit,
}: {
    urls: string[];
    max: number;
    labels: ProfileLabels;
    edit?: ProfileEdit<string[]>;
}) {
    const [editing, setEditing] = useState(false);

    if (!edit && !urls.length) return null;

    return (
        <section className="space-y-3">
            <ProfileSectionHeader
                title={labels.gallery}
                editing={Boolean(edit) && editing}
                toggle={
                    edit
                        ? { label: labels, onToggle: () => setEditing((v) => !v) }
                        : undefined
                }
            />
            <RichPageGallery
                bare
                urls={urls}
                max={max}
                image={editing ? edit?.image : undefined}
                onChange={editing ? edit?.onChange : undefined}
            />
        </section>
    );
}
