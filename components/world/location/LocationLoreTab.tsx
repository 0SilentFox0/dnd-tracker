'use client';

import { useTranslations } from 'next-intl';

import { LazyRichPageEditor as RichPageEditor } from '@/components/rich-page/LazyRichPageEditor';
import { RichPageBook } from '@/components/rich-page/RichPageBook';
import { RichPageGallery } from '@/components/rich-page/RichPageGallery';
import { RichPageText } from '@/components/rich-page/RichPageText';
import { LOCATION_GALLERY_MAX } from '@/lib/constants/campaign/world';
import { useRichPageImage } from '@/lib/hooks/world';
import type { RichDoc } from '@/types/campaign/scenario';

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
    const t = useTranslations('worldLocation.lore');

    const image = useRichPageImage(campaignId);

    return (
        <div className="space-y-4">
            {onChange ? (
                <RichPageEditor
                    lore
                    campaignId={campaignId}
                    doc={doc}
                    image={image}
                    onChange={onChange}
                />
            ) : (
                <RichPageBook lore>
                    {doc.content.length ? (
                        <RichPageText doc={doc} campaignId={campaignId} />
                    ) : (
                        <p className="text-sm text-hud-muted">{t('empty')}</p>
                    )}
                </RichPageBook>
            )}
            <RichPageGallery
                urls={gallery.urls}
                max={LOCATION_GALLERY_MAX}
                image={image}
                onChange={gallery.onChange}
            />
        </div>
    );
}
