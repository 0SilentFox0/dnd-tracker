'use client';

import { useTranslations } from 'next-intl';

import { LocationBook } from './LocationBook';
import { LocationGallery } from './LocationGallery';
import { LocationRichEditor } from './LocationRichEditor';

import { ScenarioRichText } from '@/components/scenario/page/ScenarioRichText';
import type { RichDoc } from '@/types/scenario';

export function LocationLoreTab({
    campaignId,
    doc,
    gallery,
    onChange,
}: {
    campaignId: string;
    doc: RichDoc;
    gallery: { urls: string[]; onChange?: (urls: string[]) => void };
    onChange?: (doc: RichDoc) => void;
}) {
    const t = useTranslations('world.location.lore');

    return (
        <div className="space-y-4">
            {onChange ? (
                <LocationRichEditor
                    lore
                    campaignId={campaignId}
                    doc={doc}
                    onChange={onChange}
                />
            ) : (
                <LocationBook lore>
                    {doc.content.length ? (
                        <ScenarioRichText doc={doc} campaignId={campaignId} />
                    ) : (
                        <p className="text-sm text-hud-muted">{t('empty')}</p>
                    )}
                </LocationBook>
            )}
            <LocationGallery
                campaignId={campaignId}
                urls={gallery.urls}
                onChange={gallery.onChange}
            />
        </div>
    );
}
