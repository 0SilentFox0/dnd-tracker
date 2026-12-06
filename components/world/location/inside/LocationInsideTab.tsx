'use client';

import { useTranslations } from 'next-intl';
import { Boxes } from 'lucide-react';

import { LocationRichEditor } from '../LocationRichEditor';
import { LocationBattleTrackBlock } from './LocationBattleTrackBlock';
import { LocationCollectedList } from './LocationCollectedList';
import { RollTableBlock } from './RollTableBlock';

import { EmptyState } from '@/components/common/states';
import { ScenarioBook } from '@/components/scenario/book/ScenarioBook';
import { ScenarioRichText } from '@/components/scenario/page/ScenarioRichText';
import type { LocationDraftValues } from '@/lib/hooks/world';
import { hasCollected, hasDoc } from '@/lib/utils/world/location-tabs';
import type { RichDoc } from '@/types/scenario';
import type {
    LocationCollected,
    LocationMarkerRef,
} from '@/types/world-location';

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
        values: Pick<LocationDraftValues, 'battleIds' | 'trackIds' | 'rollTables'>;
        edit: (patch: Partial<LocationDraftValues>) => void;
    };
}) {
    const t = useTranslations('worldLocation.inside');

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
                    <LocationRichEditor
                        campaignId={campaignId}
                        doc={inside}
                        label={t('editorLabel')}
                        onChange={onChange}
                    />
                </div>
            ) : null}
            {dm ? (
                <>
                    <LocationBattleTrackBlock
                        campaignId={campaignId}
                        links={dm.values}
                        onChange={dm.edit}
                    />
                    <RollTableBlock
                        tables={dm.values.rollTables}
                        onChange={(rollTables) => dm.edit({ rollTables })}
                    />
                </>
            ) : null}
            {!onChange && hasManual ? (
                <ScenarioBook variant="inline" theme="dark">
                    <div className="text-hud-ink">
                        <ScenarioRichText doc={inside} campaignId={campaignId} />
                    </div>
                </ScenarioBook>
            ) : null}
        </div>
    );
}
