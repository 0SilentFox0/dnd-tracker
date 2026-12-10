'use client';

import { ProfileFactsPanel } from './ProfileFactsPanel';
import { ProfileGalleryPanel } from './ProfileGalleryPanel';
import { ProfileLorePanel } from './ProfileLorePanel';
import type { ProfileLabels, ProfileState, ProfileValues } from './types';

export function ProfileSections<V extends ProfileValues>({
    campaignId,
    state,
    labels,
    galleryMax,
}: {
    campaignId: string;
    state: ProfileState<V>;
    labels: ProfileLabels;
    galleryMax: number;
}) {
    const { values, image, update, canEdit } = state;

    const edit = <T,>(onChange: (value: T) => void) =>
        canEdit ? { image, onChange } : undefined;

    return (
        <>
            <ProfileLorePanel
                campaignId={campaignId}
                lore={values.lore}
                labels={labels}
                edit={edit((lore) => update({ lore } as Partial<V>))}
            />
            <ProfileFactsPanel
                campaignId={campaignId}
                facts={values.facts}
                labels={labels}
                edit={edit((facts) => update({ facts } as Partial<V>))}
            />
            <ProfileGalleryPanel
                urls={values.gallery}
                max={galleryMax}
                labels={labels}
                edit={edit((gallery) => update({ gallery } as Partial<V>))}
            />
        </>
    );
}
