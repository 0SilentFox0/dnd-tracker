'use client';

import { useTranslations } from 'next-intl';

import { LocationBook } from '../LocationBook';
import { LocationRichEditor } from '../LocationRichEditor';
import { LocationFieldsEditor } from './LocationFieldsEditor';
import { LocationTemplatePicker } from './LocationTemplatePicker';

import { HudPill } from '@/components/hud/page';
import { ScenarioRichText } from '@/components/scenario/page/ScenarioRichText';
import { CommaListInput } from '@/components/ui/comma-list-input';
import { hasDoc, hasFacts } from '@/lib/utils/world/location-tabs';
import { applyTemplate } from '@/lib/utils/world/location-template';
import type {
    LocationFacts,
    LocationMarkerRef,
} from '@/types/world-location';

export interface FactsEdit {
    kind: string | null;
    onChange: (facts: LocationFacts) => void;
    onKind: (kind: string | null) => void;
}

function Heading({ children }: { children: string }) {
    return <h3 className="hud-label mb-1.5">{children}</h3>;
}

export function LocationFactsTab({
    campaignId,
    marker,
    facts,
    edit,
}: {
    campaignId: string;
    marker: LocationMarkerRef;
    facts: LocationFacts;
    edit?: FactsEdit;
}) {
    const t = useTranslations('worldLocation.facts');

    if (edit)
        return (
            <div className="space-y-4">
                <LocationTemplatePicker
                    marker={marker}
                    kind={edit.kind}
                    actions={{
                        onKind: edit.onKind,
                        onApply: (labels) =>
                            edit.onChange(applyTemplate(facts, labels)),
                    }}
                />
                <div>
                    <Heading>{t('tags')}</Heading>
                    <CommaListInput
                        aria-label={t('tags')}
                        value={facts.tags}
                        onChange={(tags) => edit.onChange({ ...facts, tags })}
                    />
                </div>
                <div>
                    <Heading>{t('fields')}</Heading>
                    <LocationFieldsEditor
                        value={facts.fields}
                        onChange={(fields) =>
                            edit.onChange({ ...facts, fields })
                        }
                    />
                </div>
                <div>
                    <Heading>{t('text')}</Heading>
                    <p className="mb-2 text-xs text-hud-muted">
                        {t('secretHint')}
                    </p>
                    <LocationRichEditor
                        campaignId={campaignId}
                        doc={facts.text}
                        label={t('editorLabel')}
                        onChange={(text) => edit.onChange({ ...facts, text })}
                    />
                </div>
            </div>
        );

    if (!hasFacts(facts))
        return <p className="text-sm text-hud-muted">{t('empty')}</p>;

    return (
        <div className="space-y-4">
            {facts.tags.length ? (
                <div className="flex flex-wrap justify-center gap-1.5">
                    {facts.tags.map((tag) => (
                        <HudPill key={tag} tone="meta">
                            {tag}
                        </HudPill>
                    ))}
                </div>
            ) : null}
            {facts.fields.length ? (
                <dl className="space-y-1.5 text-sm">
                    {facts.fields.map((f, i) => (
                        <div key={i} className="flex items-baseline gap-2">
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
            {hasDoc(facts.text) ? (
                <LocationBook>
                    <ScenarioRichText doc={facts.text} campaignId={campaignId} />
                </LocationBook>
            ) : null}
        </div>
    );
}
