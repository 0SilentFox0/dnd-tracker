'use client';

import { useState } from 'react';

import { LazyRichPageEditor as RichPageEditor } from '../LazyRichPageEditor';
import { RichPageBook } from '../RichPageBook';
import { RichPageText } from '../RichPageText';
import { ProfileSectionHeader } from './ProfileSectionHeader';
import type { ProfileEdit, ProfileLabels } from './types';

import type { RichDoc } from '@/types/campaign/scenario';

export function ProfileLorePanel({
    campaignId,
    lore,
    labels,
    edit,
}: {
    campaignId: string;
    lore: RichDoc;
    labels: ProfileLabels;
    edit?: ProfileEdit<RichDoc>;
}) {
    const [editing, setEditing] = useState(false);

    return (
        <section className="space-y-3">
            <ProfileSectionHeader
                title={labels.lore}
                editing={Boolean(edit) && editing}
                toggle={
                    edit
                        ? { label: labels, onToggle: () => setEditing((v) => !v) }
                        : undefined
                }
            />
            {edit && editing ? (
                <RichPageEditor
                    lore="bestiary"
                    campaignId={campaignId}
                    doc={lore}
                    image={edit.image}
                    label={labels.lore}
                    onChange={edit.onChange}
                />
            ) : lore.content.length ? (
                <RichPageBook lore="bestiary">
                    <RichPageText doc={lore} campaignId={campaignId} />
                </RichPageBook>
            ) : (
                <p className="text-base text-hud-muted">{labels.emptyLore}</p>
            )}
        </section>
    );
}
