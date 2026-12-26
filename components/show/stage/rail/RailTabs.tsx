'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { AudioDock } from '@/components/audio/AudioDock';
import { HudTabs } from '@/components/hud/form';
import { ShowWorldControls } from '@/components/show/world/ShowWorldControls';
import { SoundboardPanel } from '@/components/soundboard/SoundboardPanel';
import { useCall, useCallDockSlot } from '@/lib/hooks/call';
import type { ShowControl } from '@/lib/hooks/show';
import type { ShowState } from '@/types/media/show';

type RailTab = 'world' | 'music' | 'sounds' | 'call';

export function RailTabs({
    campaignId,
    show,
    control,
    fill,
}: {
    campaignId: string;
    show: ShowState | null;
    control: ShowControl;
    fill: boolean;
}) {
    const t = useTranslations('show');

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
        <HudTabs
            value={tab}
            onValueChange={setTab}
            styles={{ variant: 'line', fill }}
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
    );
}
