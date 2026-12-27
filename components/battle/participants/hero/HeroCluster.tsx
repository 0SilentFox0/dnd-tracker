'use client';

import { type ComponentProps, memo, useMemo, useState } from 'react';

import { HeroMedallion } from './HeroMedallion';
import { RecommendedSpells } from './RecommendedSpells';
import { SpellSlotRow } from './SpellSlotRow';

import { TurnTimerBar } from '@/components/battle/hud';
import { MagicPoolBar } from '@/components/battle/magic/MagicPoolBar';
import {
    useHudSlot,
    useHudSlotTargets,
} from '@/components/battle/scene/layout/grid/hud-slot-context';
import { HUD_FRAME_PANEL } from '@/components/hud';
import {
    useBattleSceneData,
    useBattleSpellLibrary,
    useHudBlock,
    useMagicPool,
} from '@/lib/hooks/battle';
import { useText } from '@/lib/i18n/react/use-text';
import { canPay } from '@/lib/utils/battle/economy/access';
import { costOfSpell } from '@/lib/utils/battle/economy/costs';
import { heroForm } from '@/lib/utils/battle/hud-layout';
import {
    defaultSlotLevel,
    heroSlotViews,
    slotLevelOpen,
} from '@/lib/utils/battle/view';
import { spellActionNotes } from '@/lib/utils/battle/view/dock/action-price';
import { spellCounter } from '@/lib/utils/battle/view/magic';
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

    const magicPool = useMagicPool(hero);

    const { collapsed } = useHudBlock('hero');

    const slot = useHudSlot();

    const timerElsewhere = !!useHudSlotTargets()?.timer;

    // the grid sizes the cluster by its block, not by the window
    const fit = slot && heroForm(slot.px, !timerElsewhere);

    const small = phone || collapsed || !!fit?.small;

    const spells = useBattleSpellLibrary(hero, {
        isOpen: !small && !viewer.readOnly,
        free: false,
    });

    const showRibbon =
        !small &&
        !viewer.readOnly &&
        spells.length > 0 &&
        (!fit || fit.ribbon);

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
            style={
                fit
                    ? ({ '--medal-zoom': fit.zoom } as React.CSSProperties)
                    : undefined
            }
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
                    data-tight={(!!fit && !fit.slotRow) || undefined}
                >
                    <div
                        aria-hidden
                        className={`${HUD_FRAME_PANEL} hud-ribbon-frame`}
                    />
                    {slotLevelOpen(slots, level) && (
                        <HeroSpells hero={hero} spells={spells} level={level} />
                    )}
                    {(!fit || fit.slotRow) && (
                        <SpellSlotRow
                            slots={slots}
                            selected={level}
                            onSelect={(next) =>
                                setPicked({ heroId, level: next })
                            }
                            layout="column"
                        />
                    )}
                    {magicPool && (!fit || fit.slotRow) && (
                        <div className="hud-ribbon-slots w-28">
                            <MagicPoolBar {...magicPool} />
                        </div>
                    )}
                </div>
            )}
        </div>
    );
});

function HeroSpells({
    hero,
    ...list
}: { hero: BattleParticipant } & Pick<
    ComponentProps<typeof RecommendedSpells>,
    'spells' | 'level'
>) {
    const { battle } = useBattleSceneData();

    const text = useText();

    return (
        <RecommendedSpells
            {...list}
            affordable={(s) =>
                canPay(hero, costOfSpell(s), battle.rules)
            }
            notesOf={(s) => {
                const { price, reason } = spellActionNotes(
                    hero,
                    s,
                    battle.rules
                );

                return {
                    price: price && text(price),
                    reason: reason && text(reason),
                };
            }}
            counterOf={(s) => {
                const line = spellCounter(
                    battle.rules,
                    hero,
                    s
                );

                return line && text(line);
            }}
        />
    );
}
