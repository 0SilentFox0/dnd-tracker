'use client';

import type { Ref } from 'react';

import { HudBlock } from './HudBlock';

import { HeroCluster } from '@/components/battle/participants/hero/HeroCluster';
import { useBattleSceneData, useHudBlock } from '@/lib/hooks/battle';

const BAR =
    'pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end gap-2 px-2 pt-2 pb-[max(0.25rem,env(safe-area-inset-bottom))] *:pointer-events-auto';

export function MobileBottomBar({ bindDock }: { bindDock: Ref<HTMLDivElement> }) {
    const {
        roster: { hero },
    } = useBattleSceneData();

    const { collapsed: heroCollapsed } = useHudBlock('hero');

    return (
        <div data-float-bar={hero ? 'dock' : undefined} className={BAR}>
            {hero && (
                <HudBlock
                    ignoreAll
                    block="hero"
                    edge="left"
                    className="relative min-h-6 items-end gap-1"
                    detachedButton={
                        heroCollapsed
                            ? 'bottom-0 left-0'
                            : 'top-0 left-[70px]'
                    }
                >
                    <HeroCluster hero={hero} phone />
                </HudBlock>
            )}
            <HudBlock
                ignoreAll
                block="dock"
                edge="bottom"
                align="end"
                className="relative min-w-0 flex-1"
                detachedButton="top-0 right-1 -translate-y-full"
            >
                <div
                    ref={bindDock}
                    className="flex min-w-0 flex-col items-end gap-2"
                />
            </HudBlock>
        </div>
    );
}
