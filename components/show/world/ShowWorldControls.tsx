'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Footprints, Map as MapIcon, Presentation } from 'lucide-react';

import { useWorldPicks } from './useWorldPicks';

import { SHOW_TONE, ShowButton } from '@/components/show/stage/show-ui';
import { WorldTravelDialog } from '@/components/show/world/WorldTravelDialog';
import { SelectField } from '@/components/ui/select-field';
import { WorldMapLink } from '@/components/world/WorldMapLink';
import type { ShowControl } from '@/lib/hooks/show';
import { cn } from '@/lib/utils';
import { mapPath } from '@/lib/utils/world/tree';
import type { WorldMapSummary } from '@/types/campaign/world';
import type { ShowState } from '@/types/media/show';

const SELECT =
    'h-7 min-w-0 max-w-48 rounded-sm border-0 bg-transparent px-1 py-0 text-xs opacity-75 shadow-none hover:opacity-100 data-[size=default]:h-7 dark:bg-transparent dark:hover:bg-transparent';

const mapOptions = (maps: WorldMapSummary[]) =>
    maps
        .map((map) => ({ map, path: mapPath(maps, map.id) }))
        .sort((a, b) =>
            a.path
                .map((p) => p.name)
                .join('\0')
                .localeCompare(b.path.map((p) => p.name).join('\0'))
        )
        .map(({ map, path }) => ({
            value: map.id,
            label: `${'\u00a0\u00a0'.repeat(path.length - 1)}${map.name}`,
        }));

export function ShowWorldControls({
    campaignId,
    show,
    control,
}: {
    campaignId: string;
    show: ShowState | null;
    control: ShowControl;
}) {
    const t = useTranslations('world.show');

    const { maps, mapId, focusId, showing, markers, ...pick } = useWorldPicks(
        campaignId,
        show?.world,
        control
    );

    const [travelOpen, setTravelOpen] = useState(false);

    if (!maps || maps.length === 0)
        return <WorldLink campaignId={campaignId} />;

    return (
        <div className="flex flex-wrap items-center gap-2">
            <ShowButton
                aria-label={t('present')}
                title={t('present')}
                disabled={control.pending || !mapId}
                aria-pressed={showing}
                onClick={() => pick.present(focusId || undefined)}
            >
                <MapIcon className="size-4" />
                <span className="text-xs">{t('present')}</span>
            </ShowButton>
            <SelectField
                aria-label={t('map')}
                value={mapId ?? ''}
                onValueChange={pick.pickMap}
                options={mapOptions(maps)}
                triggerClassName={SELECT}
            />
            <SelectField
                aria-label={t('focus')}
                value={focusId ?? ''}
                onValueChange={pick.pickFocus}
                disabled={control.pending}
                allowNone
                noneLabel={t('noFocus')}
                options={markers.map((m) => ({
                    value: m.id,
                    label: m.name,
                }))}
                triggerClassName={SELECT}
            />
            {show?.world && (
                <ShowButton
                    aria-label={t('toSlides')}
                    title={t('toSlidesTitle')}
                    disabled={control.pending}
                    onClick={() => void control.send({ action: 'worldOff' })}
                >
                    <Presentation className="size-4" />
                    <span className="text-xs">{t('toSlides')}</span>
                </ShowButton>
            )}
            <ShowButton
                aria-label={t('travel')}
                title={t('travelTitle')}
                disabled={!mapId}
                onClick={() => setTravelOpen(true)}
            >
                <Footprints className="size-4" />
                <span className="text-xs">{t('travel')}</span>
            </ShowButton>
            {mapId && (
                <WorldTravelDialog
                    campaignId={campaignId}
                    mapId={mapId}
                    open={travelOpen}
                    onOpenChange={setTravelOpen}
                    onMoved={pick.followTravel}
                />
            )}
            <WorldLink campaignId={campaignId} />
        </div>
    );
}

function WorldLink({ campaignId }: { campaignId: string }) {
    return (
        <div className={cn('ml-auto flex justify-end', SHOW_TONE.muted)}>
            <WorldMapLink campaignId={campaignId} variant="button" newTab />
        </div>
    );
}
