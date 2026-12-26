'use client';

import { useTranslations } from 'next-intl';
import { Boxes, Lock } from 'lucide-react';

import { LocationBattleTrackBlock } from './LocationBattleTrackBlock';
import { LocationCollectedList } from './LocationCollectedList';

import { EmptyState } from '@/components/common/states';
import { LazyRichPageEditor as RichPageEditor } from '@/components/rich-page/LazyRichPageEditor';
import { RichPageBook } from '@/components/rich-page/RichPageBook';
import { RichPageText } from '@/components/rich-page/RichPageText';
import { type LocationDraftValues, useRichPageImage } from '@/lib/hooks/world';
import { hasCollected, hasDoc } from '@/lib/utils/world/location/tabs';
import type { RichDoc } from '@/types/campaign/scenario';
import type {
    LocationCollected,
    LocationMarkerRef,
} from '@/types/campaign/world-location';

export function LocationInsideTab({
    campaignId,
    inside,
    collected,
    actions,
    onChange,
    dm,
}: {
    campaignId: string;
    inside: RichDoc;
    collected: LocationCollected;
    actions: { onOpenMarker: (marker: LocationMarkerRef) => void };
    onChange?: (doc: RichDoc) => void;
    dm?: {
        values: Pick<LocationDraftValues, 'battleIds' | 'trackIds'>;
        edit: (patch: Partial<LocationDraftValues>) => void;
    };
}) {
    const t = useTranslations('worldLocation.inside');

    const image = useRichPageImage(campaignId);

    const hasManual = hasDoc(inside);

    if (!onChange && !hasManual && !hasCollected(collected))
        return <EmptyState icon={Boxes} title={t('empty')} />;

    return (
        <div className="space-y-4">
            <LocationCollectedList
                campaignId={campaignId}
                collected={collected}
                actions={actions}
            />
            {onChange ? (
                <div className="space-y-2">
                    <h3 className="hud-label">{t('manual')}</h3>
                    <RichPageEditor
                        campaignId={campaignId}
                        image={image}
                        doc={inside}
                        label={t('editorLabel')}
                        onChange={onChange}
                    />
                </div>
            ) : null}
            {dm ? (
                <section className="space-y-3 pt-2">
                    <h3 className="hud-label flex items-center gap-2">
                        <span aria-hidden className="h-px flex-1 bg-hud-line" />
                        <Lock className="size-3" aria-hidden />
                        {t('dmOnly')}
                        <span aria-hidden className="h-px flex-1 bg-hud-line" />
                    </h3>
                    <LocationBattleTrackBlock
                        campaignId={campaignId}
                        links={dm.values}
                        onChange={dm.edit}
                    />
                </section>
            ) : null}
            {!onChange && hasManual ? (
                <RichPageBook>
                    <RichPageText doc={inside} campaignId={campaignId} />
                </RichPageBook>
            ) : null}
        </div>
    );
}
