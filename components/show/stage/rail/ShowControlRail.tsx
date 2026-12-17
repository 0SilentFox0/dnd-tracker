'use client';

import { useTranslations } from 'next-intl';

import { ShowNowCard } from './ShowNowCard';
import { ShowNowPlaying } from './ShowNowPlaying';

import './show-console.css';
import { AudioDock } from '@/components/audio/AudioDock';
import { ShowLayerPanel } from '@/components/show/stage/live/ShowLayerPanel';
import { ShowDeckStrip } from '@/components/show/stage/ShowDeckStrip';
import { ShowWorldControls } from '@/components/show/world/ShowWorldControls';
import { SoundboardPanel } from '@/components/soundboard/SoundboardPanel';
import { Disclosure } from '@/components/ui/disclosure';
import { type LayerPanelModel, type ShowControl, useDeck } from '@/lib/hooks/show';
import type { ShowState } from '@/types/show';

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
    const t = useTranslations('show');

    const { data: deck } = useDeck(campaignId, show?.deckId ?? null, {
        refetchOnMount: false,
    });

    const on = live && new Set(live.rows.filter((r) => r.on).map((r) => r.layer.id));

    const layers = on
        ? show?.slide?.layers?.filter((l) => on.has(l.id))
        : show?.slide?.layers;

    return (
        <div className="min-w-0 space-y-4">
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
            <Disclosure summary={t('rail.world')} defaultOpen={!!show?.world}>
                <ShowWorldControls
                    campaignId={campaignId}
                    show={show}
                    control={control}
                />
            </Disclosure>
            <Disclosure summary={t('rail.music')}>
                <div className="w-full pb-2 [&>div]:w-full">
                    {/* the chrome's hidden dock owns the YouTube player */}
                    <AudioDock placement="inline" video={false} />
                </div>
            </Disclosure>
            <Disclosure summary={t('rail.sounds')}>
                <SoundboardPanel
                    campaignId={campaignId}
                    collapsible={false}
                    refetchOnMount={false}
                />
            </Disclosure>
        </div>
    );
}
