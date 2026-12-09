'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { ProfileSectionHeader } from './ProfileSectionHeader';

import { LazyRichPageEditor as RichPageEditor } from '@/components/rich-page/LazyRichPageEditor';
import { RichPageBook } from '@/components/rich-page/RichPageBook';
import { RichPageText } from '@/components/rich-page/RichPageText';
import type { ImageUploadPort } from '@/components/rich-page/types';
import type { RichDoc } from '@/types/scenario';

export function UnitLorePanel({
    campaignId,
    lore,
    edit,
}: {
    campaignId: string;
    lore: RichDoc;
    edit?: { onChange: (doc: RichDoc) => void; image: ImageUploadPort };
}) {
    const t = useTranslations('units.view.profile');

    const [editing, setEditing] = useState(false);

    const active = Boolean(edit) && editing;

    return (
        <section className="space-y-3">
            <ProfileSectionHeader
                title={t('lore')}
                editing={active}
                onToggle={edit ? () => setEditing((v) => !v) : undefined}
            />
            {edit && editing ? (
                <RichPageEditor
                    lore="bestiary"
                    campaignId={campaignId}
                    doc={lore}
                    image={edit.image}
                    label={t('lore')}
                    onChange={edit.onChange}
                />
            ) : lore.content.length ? (
                <RichPageBook lore="bestiary">
                    <RichPageText doc={lore} campaignId={campaignId} />
                </RichPageBook>
            ) : (
                <p className="text-sm text-hud-muted">{t('emptyLore')}</p>
            )}
        </section>
    );
}
