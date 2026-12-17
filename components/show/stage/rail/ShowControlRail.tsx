'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { ShowNowCard } from './ShowNowCard';
import { ShowNowPlaying } from './ShowNowPlaying';

import './show-console.css';
import { AudioDock } from '@/components/audio/AudioDock';
import { HudTabs } from '@/components/hud/form';
import { ShowLayerPanel } from '@/components/show/stage/live/ShowLayerPanel';
import { ShowDeckStrip } from '@/components/show/stage/ShowDeckStrip';
import { ShowWorldControls } from '@/components/show/world/ShowWorldControls';
import { SoundboardPanel } from '@/components/soundboard/SoundboardPanel';
import { useCall, useCallDockSlot } from '@/lib/hooks/call';
import { type LayerPanelModel, type ShowControl, useDeck } from '@/lib/hooks/show';
import { cn } from '@/lib/utils';
import type { ShowState } from '@/types/show';

type RailTab = 'world' | 'music' | 'sounds' | 'call';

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

    const worldOn = !!show?.world;

    const [tab, setTab] = useState<RailTab>(worldOn ? 'world' : 'music');

    const callOn = !!useCall().availability?.voice;

    const bindCallSlot = useCallDockSlot(
        callOn && tab === 'call' ? 'showConsole' : 'none'
    );

    const [seenWorld, setSeenWorld] = useState(worldOn);

    if (worldOn !== seenWorld) {
        setSeenWorld(worldOn);

        if (worldOn) setTab('world');
    }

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
            <HudTabs
                value={tab}
                onValueChange={setTab}
                styles={{ variant: 'line', fill: layout === 'rail' }}
                tabs={[
                    {
                        id: 'world',
                        label: t('rail.world'),
                        content: (
                            <ShowWorldControls
                                campaignId={campaignId}
                                show={show}
                                control={control}
                            />
                        ),
                    },
                    {
                        id: 'music',
                        label: t('rail.music'),
                        content: (
                            <div className="w-full [&>div]:w-full">
                                {/* the chrome's hidden dock owns the YouTube player; ShowNowPlaying owns unlock */}
                                <AudioDock
                                    placement="inline"
                                    video={false}
                                    unlock={false}
                                />
                            </div>
                        ),
                    },
                    {
                        id: 'sounds',
                        label: t('rail.sounds'),
                        content: (
                            <SoundboardPanel
                                campaignId={campaignId}
                                collapsible={false}
                                refetchOnMount={false}
                            />
                        ),
                    },
                    ...(callOn
                        ? [
                              {
                                  id: 'call' as const,
                                  label: t('rail.call'),
                                  content: (
                                      <div
                                          ref={bindCallSlot}
                                          className="flex w-full flex-col gap-2 [&>div]:w-full [&>div>div]:items-stretch"
                                      />
                                  ),
                              },
                          ]
                        : []),
                ]}
            />
        </div>
    );
}
