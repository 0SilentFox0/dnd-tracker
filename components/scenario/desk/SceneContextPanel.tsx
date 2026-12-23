'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Image as ImageIcon, MapPin, Swords } from 'lucide-react';

import { BattleTab } from './context/BattleTab';
import { LocationTab } from './context/LocationTab';
import { MediaTab } from './context/MediaTab';
import { QuickActions } from './context/QuickActions';
import { SessionHead } from './context/SessionHead';
import type { SceneTabProps, SectionTarget } from './context/types';

import { HudTabs } from '@/components/hud/form';

type Tab = 'media' | 'battle' | 'location';

/** Must be rendered inside `SceneLive`: the tabs read its audio player. */
export function SceneContextPanel({
    section,
    layout,
    ...scene
}: SceneTabProps & { section: SectionTarget; layout: 'rail' | 'sheet' }) {
    const t = useTranslations('scenarioDesk.panel.tabs');

    const [tab, setTab] = useState<Tab>('media');

    return (
        <div className="sd-ctx" data-layout={layout}>
            <div className="sd-panel sd-ctx-head" data-tour="scenario.dock">
                <SessionHead campaignId={scene.campaignId} />
                <QuickActions
                    page={scene.page}
                    play={scene.play}
                    section={section}
                />
            </div>
            <HudTabs<Tab>
                value={tab}
                onValueChange={setTab}
                keepMounted
                styles={{ variant: 'line', trigger: 'sd-tab' }}
                tabs={[
                    {
                        id: 'media',
                        label: t('media'),
                        icon: <ImageIcon />,
                        content: <MediaTab {...scene} />,
                    },
                    {
                        id: 'battle',
                        label: t('battle'),
                        icon: <Swords />,
                        content: <BattleTab {...scene} />,
                    },
                    {
                        id: 'location',
                        label: t('location'),
                        icon: <MapPin />,
                        content: <LocationTab {...scene} />,
                    },
                ]}
            />
        </div>
    );
}
