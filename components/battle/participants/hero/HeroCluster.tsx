'use client';

import { memo, useMemo, useState } from 'react';

import { HeroMedallion } from './HeroMedallion';
import { RecommendedSpells } from './RecommendedSpells';
import { SpellSlotRow } from './SpellSlotRow';

import { TurnTimerBar } from '@/components/battle/hud';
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
    const [pickedLevel, setLevel] = useState<number | null>(null);

    const { viewer } = useBattleSceneData();

    const { collapsed } = useHudBlock('hero');

    const small = phone || collapsed;

    const spells = useBattleSpellLibrary(hero, {
        isOpen: !small && !viewer.readOnly,
        free: false,
    });

    const showRibbon = !small && !viewer.readOnly && spells.length > 0;

    const slots = useMemo(
        () => (showRibbon ? heroSlotViews(hero) : []),
        [showRibbon, hero]
    );

    const level = pickedLevel ?? defaultSlotLevel(slots);

    if (phone && collapsed) return null;

    return (
        <div
            data-tour="battle.hero"
            className="pointer-events-auto relative flex items-center"
        >
            <div className="flex flex-col">
                <HeroMedallion hero={hero} small={small} />
                {!showRibbon && (
                    <div className="hud-timer-under relative h-0.5 empty:hidden">
                        <TurnTimerBar line />
                    </div>
                )}
            </div>
            {showRibbon && (
                <div className="hud-ribbon">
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
                    <SpellSlotRow
                        slots={slots}
                        selected={level}
                        onSelect={setLevel}
                        layout="column"
                    />
                    <TurnTimerBar line />
                </div>
            )}
        </div>
    );
});
