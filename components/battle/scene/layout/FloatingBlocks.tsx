'use client';

import { HudBlock } from './HudBlock';
import { INITIATIVE_WIDTH_CLASS } from './initiative-width';

import { HeroCluster } from '@/components/battle/participants/hero/HeroCluster';
import { InitiativeTrack } from '@/components/battle/participants/InitiativeTrack';
import { useBattleSceneData } from '@/lib/hooks/battle';

export function FloatingInitiative({
    onReorder,
}: {
    onReorder: Parameters<typeof InitiativeTrack>[0]['onReorder'];
}) {
    return (
        <HudBlock
            block="initiative"
            edge="top"
            align="center"
            className={`pointer-events-none absolute top-2 left-1/2 z-20 ${INITIATIVE_WIDTH_CLASS} -translate-x-1/2`}
        >
            <div className="pointer-events-auto mx-auto w-fit max-w-full">
                <InitiativeTrack onReorder={onReorder} />
            </div>
        </HudBlock>
    );
}

export function FloatingHero() {
    const {
        roster: { hero },
    } = useBattleSceneData();

    if (!hero) return null;

    return (
        <HudBlock
            block="hero"
            edge="bottom"
            align="end"
            className="pointer-events-none absolute bottom-3 left-3 z-20"
            detachedButton="top-0 left-[150px] aria-[expanded=false]:-top-3 aria-[expanded=false]:left-[84px]"
        >
            <HeroCluster hero={hero} />
        </HudBlock>
    );
}
