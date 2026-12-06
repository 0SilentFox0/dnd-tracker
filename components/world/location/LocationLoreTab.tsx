'use client';

import { useTranslations } from 'next-intl';

import { LocationGallery } from './LocationGallery';
import { LocationRichEditor } from './LocationRichEditor';

import { ScenarioBook } from '@/components/scenario/book/ScenarioBook';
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
                    campaignId={campaignId}
                    doc={doc}
                    onChange={onChange}
                />
            ) : (
                <ScenarioBook variant="inline" theme="dark">
                    <div className="text-hud-ink">
                        {doc.content.length ? (
                            <ScenarioRichText
                                doc={doc}
                                campaignId={campaignId}
                            />
                        ) : (
                            <p className="text-sm text-hud-muted">
                                {t('empty')}
                            </p>
                        )}
                    </div>
                </ScenarioBook>
            )}
            <LocationGallery
                campaignId={campaignId}
                urls={gallery.urls}
                onChange={gallery.onChange}
            />
        </div>
    );
}
