'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { ProfileSectionHeader } from './ProfileSectionHeader';

import { HudPill } from '@/components/hud/page';
import { FactsEditor } from '@/components/rich-page/facts/FactsEditor';
import { RichPageBook } from '@/components/rich-page/RichPageBook';
import { RichPageText } from '@/components/rich-page/RichPageText';
import type { ImageUploadPort } from '@/components/rich-page/types';
import type { PageFacts } from '@/types/rich-page';

export function UnitProfileFacts({
    campaignId,
    facts,
    edit,
}: {
    campaignId: string;
    facts: PageFacts;
    edit?: { onChange: (facts: PageFacts) => void; image: ImageUploadPort };
}) {
    const t = useTranslations('units.view.profile');

    const [editing, setEditing] = useState(false);

    const empty =
        !facts.tags.length && !facts.fields.length && !facts.text.content.length;

    if (empty && !edit) return null;

    const active = Boolean(edit) && editing;

    return (
        <section className="space-y-3">
            <ProfileSectionHeader
                title={t('facts')}
                editing={active}
                onToggle={edit ? () => setEditing((v) => !v) : undefined}
            />
            {edit && editing ? (
                <FactsEditor
                    campaignId={campaignId}
                    facts={facts}
                    image={edit.image}
                    onChange={edit.onChange}
                />
            ) : empty ? (
                <p className="text-sm text-hud-muted">{t('emptyFacts')}</p>
            ) : (
                <div className="space-y-4">
                    {facts.tags.length ? (
                        <ul
                            aria-label={t('tags')}
                            className="flex flex-wrap gap-1.5"
                        >
                            {facts.tags.map((tag) => (
                                <li key={tag}>
                                    <HudPill tone="meta">{tag}</HudPill>
                                </li>
                            ))}
                        </ul>
                    ) : null}
                    {facts.fields.length ? (
                        <dl className="space-y-1.5 text-sm">
                            {facts.fields.map((f, i) => (
                                <div
                                    key={i}
                                    className="flex items-baseline gap-2"
                                >
                                    <dt className="text-hud-muted">{f.key}</dt>
                                    <span
                                        aria-hidden
                                        className="flex-1 border-b border-dotted border-hud-faint-deco"
                                    />
                                    <dd className="text-right text-hud-ink">
                                        {f.value}
                                    </dd>
                                </div>
                            ))}
                        </dl>
                    ) : null}
                    {facts.text.content.length ? (
                        <RichPageBook lore="bestiary">
                            <RichPageText
                                doc={facts.text}
                                campaignId={campaignId}
                            />
                        </RichPageBook>
                    ) : null}
                </div>
            )}
        </section>
    );
}
