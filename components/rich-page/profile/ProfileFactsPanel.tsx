'use client';

import { useState } from 'react';

import { FactsEditor } from '../facts/FactsEditor';
import { RichPageBook } from '../RichPageBook';
import { RichPageText } from '../RichPageText';
import { ProfileSectionHeader } from './ProfileSectionHeader';
import type { ProfileEdit, ProfileLabels } from './types';

import { HudPill } from '@/components/hud/page';
import type { PageFacts } from '@/types/campaign/rich-page';

export function ProfileFactsPanel({
    campaignId,
    facts,
    labels,
    edit,
}: {
    campaignId: string;
    facts: PageFacts;
    labels: ProfileLabels;
    edit?: ProfileEdit<PageFacts>;
}) {
    const [editing, setEditing] = useState(false);

    const empty =
        !facts.tags.length && !facts.fields.length && !facts.text.content.length;

    if (empty && !edit) return null;

    const active = Boolean(edit) && editing;

    return (
        <section className="space-y-3">
            <ProfileSectionHeader
                title={labels.facts}
                editing={active}
                toggle={
                    edit
                        ? { label: labels, onToggle: () => setEditing((v) => !v) }
                        : undefined
                }
            />
            {edit && editing ? (
                <FactsEditor
                    campaignId={campaignId}
                    facts={facts}
                    image={edit.image}
                    onChange={edit.onChange}
                />
            ) : empty ? (
                <p className="text-lg text-hud-muted">{labels.emptyFacts}</p>
            ) : (
                <div className="space-y-4">
                    {facts.tags.length ? (
                        <ul
                            aria-label={labels.tags}
                            className="flex flex-wrap gap-1.5"
                        >
                            {facts.tags.map((tag, i) => (
                                <li key={`${i}-${tag}`}>
                                    <HudPill tone="meta">{tag}</HudPill>
                                </li>
                            ))}
                        </ul>
                    ) : null}
                    {facts.fields.length ? (
                        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                            {facts.fields.map((f, i) => (
                                <div key={i} className="space-y-0.5">
                                    <dt className="text-sm font-semibold uppercase tracking-wider text-hud-muted">
                                        {f.key}
                                    </dt>
                                    <dd className="text-lg leading-snug text-hud-ink">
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
