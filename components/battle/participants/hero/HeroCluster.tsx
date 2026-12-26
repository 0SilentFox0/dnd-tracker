'use client';

import { memo, useMemo, useState } from 'react';

import { HeroMedallion } from './HeroMedallion';
import { RecommendedSpells } from './RecommendedSpells';
import { SpellSlotRow } from './SpellSlotRow';

import { TurnTimerBar } from '@/components/battle/hud';
import {
    useHudSlot,
    useHudSlotTargets,
} from '@/components/battle/scene/layout/grid/hud-slot-context';
import { HUD_FRAME_PANEL } from '@/components/hud';
import {
    useBattleSceneData,
    useBattleSpellLibrary,
    useHudBlock,
} from '@/lib/hooks/battle';
import {
    defaultSlotLevel,
    heroSlotViews,
    slotLevelOpen,
} from '@/lib/utils/battle/view';
import type { BattleParticipant } from '@/types/battle';

export const HeroCluster = memo(function HeroCluster({
    hero,
    phone = false,
}: {
    hero: BattleParticipant;
    phone?: boolean;
}) {
    const [picked, setPicked] = useState<{ heroId: string; level: number }>();

    const heroId = hero.basicInfo.id;

    const { viewer } = useBattleSceneData();

    const { collapsed } = useHudBlock('hero');

    // the grid sizes the cluster by its block, not by the window
    const width = useHudSlot()?.px.w;

    const timerElsewhere = !!useHudSlotTargets()?.timer;

    const small = phone || collapsed || (!!width && width < 160);

    const spells = useBattleSpellLibrary(hero, {
        isOpen: !small && !viewer.readOnly,
        free: false,
    });

    const showRibbon =
        !small &&
        !viewer.readOnly &&
        spells.length > 0 &&
        (!width || width >= 500);

    const slots = useMemo(
        () => (showRibbon ? heroSlotViews(hero) : []),
        [showRibbon, hero]
    );

    const level =
        picked?.heroId === heroId ? picked.level : defaultSlotLevel(slots);

    if (phone && collapsed) return null;

    return (
        <div
            data-tour="battle.hero"
            className="pointer-events-auto relative flex items-center"
        >
            <div className="flex flex-col">
                <HeroMedallion hero={hero} small={small} />
                {!timerElsewhere && (
                    <div className="px-3 empty:hidden">
                        <TurnTimerBar />
                    </div>
                )}
            </div>
            {showRibbon && (
                <div
                    className="hud-ribbon"
                    data-tight={(!!width && width < 700) || undefined}
                >
                    <div
                        aria-hidden
                        className={`${HUD_FRAME_PANEL} hud-ribbon-frame`}
                    />
                    {slotLevelOpen(slots, level) && (
                        <RecommendedSpells
                            spells={spells}
                            level={level}
                            actionLeft={!hero.actionFlags.hasUsedAction}
                        />
                    )}
                    {(!width || width >= 700) && (
                        <SpellSlotRow
                            slots={slots}
                            selected={level}
                            onSelect={(next) =>
                                setPicked({ heroId, level: next })
                            }
                            layout="column"
                        />
                    )}
                </div>
            )}
        </div>
    );
});
