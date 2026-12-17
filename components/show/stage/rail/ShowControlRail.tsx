'use client';

import { useTranslations } from 'next-intl';

import { ShowNowCard } from './ShowNowCard';

import './show-console.css';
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

    return (
        <div className="min-w-0 space-y-4">
            <ShowNowCard show={show} deck={deck ?? null} />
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
