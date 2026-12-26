'use client';

import { RailTabs } from './RailTabs';
import { ShowNowCard } from './ShowNowCard';
import { ShowNowPlaying } from './ShowNowPlaying';

import './show-console.css';
import { ShowLayerPanel } from '@/components/show/stage/live/ShowLayerPanel';
import { ShowDeckStrip } from '@/components/show/stage/ShowDeckStrip';
import { type LayerPanelModel, type ShowControl, useDeck } from '@/lib/hooks/show';
import { cn } from '@/lib/utils';
import type { ShowState } from '@/types/media/show';

export function ShowControlRail({
    campaignId,
    show,
    control,
    layout,
    live,
}: {
    campaignId: string;
    show: ShowState | null;
    control: ShowControl;
    layout: 'rail' | 'sheet';
    live?: LayerPanelModel;
}) {
    const { data: deck } = useDeck(campaignId, show?.deckId ?? null, {
        refetchOnMount: false,
    });

    const on = live && new Set(live.rows.filter((r) => r.on).map((r) => r.layer.id));

    const layers = on
        ? show?.slide?.layers?.filter((l) => on.has(l.id))
        : show?.slide?.layers;

    return (
        <div
            className={cn(
                'flex min-w-0 flex-col gap-4',
                layout === 'rail' && 'h-full min-h-0'
            )}
        >
            <div
                className={cn(
                    'flex shrink-0 flex-col gap-4',
                    layout === 'rail' && 'max-h-[60%] overflow-y-auto'
                )}
            >
                <ShowNowPlaying />
                <ShowNowCard show={show} deck={deck ?? null} layers={layers} />
                {live && <ShowLayerPanel panel={live} />}
                {(layout === 'sheet' || !show?.deckId) && (
                    <ShowDeckStrip
                        campaignId={campaignId}
                        show={show}
                        control={control}
                        orientation={layout === 'sheet' ? 'grid' : 'row'}
                    />
                )}
            </div>
            <RailTabs
                campaignId={campaignId}
                show={show}
                control={control}
                fill={layout === 'rail'}
            />
        </div>
    );
}
