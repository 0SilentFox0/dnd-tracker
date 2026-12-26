'use client';

import { useTranslations } from 'next-intl';

import { LocationTemplatePicker } from './LocationTemplatePicker';

import { HudPill } from '@/components/hud/page';
import { FactsEditor } from '@/components/rich-page/facts/FactsEditor';
import { RichPageBook } from '@/components/rich-page/RichPageBook';
import { RichPageText } from '@/components/rich-page/RichPageText';
import { useRichPageImage } from '@/lib/hooks/world';
import { hasDoc, hasFacts } from '@/lib/utils/world/location/tabs';
import { applyTemplate } from '@/lib/utils/world/location/template';
import type {
    LocationFacts,
    LocationMarkerRef,
} from '@/types/campaign/world-location';

export interface FactsEdit {
    kind: string | null;
    onChange: (facts: LocationFacts) => void;
    onKind: (kind: string | null) => void;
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

    const image = useRichPageImage(campaignId);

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
                <FactsEditor
                    campaignId={campaignId}
                    facts={facts}
                    image={image}
                    onChange={edit.onChange}
                />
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
                <RichPageBook>
                    <RichPageText doc={facts.text} campaignId={campaignId} />
                </RichPageBook>
            ) : null}
        </div>
    );
}
