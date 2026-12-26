'use client';

import { useMemo } from 'react';

import { DockWaiting } from './DockWaiting';
import { HeroExtras } from './HeroExtras';

import { CheckRollDialog } from '@/components/battle/overlays/CheckRollDialog';
import { PromptBoundary } from '@/components/battle/scene/BattleBoundaries';
import {
    HudSlotContext,
    useHudSlotTargets,
} from '@/components/battle/scene/layout/grid/hud-slot-context';
import {
    SceneSlotsContext,
    useSceneSlot,
} from '@/components/battle/scene/layout/SceneSlots';
import { MyTurnControls } from '@/components/battle/turn/MyTurnControls';
import { BattleStatus } from '@/lib/constants/battle';
import { useBattleSceneData } from '@/lib/hooks/battle';
import { myTurnKey, showDock } from '@/lib/utils/battle/view';

export function TurnDock() {
    const {
        battle,
        roster: { hero },
        turn: { current, isMyTurn },
        viewer: { readOnly },
    } = useBattleSceneData();

    const dockSlot = useSceneSlot('dock');

    const targets = useHudSlotTargets();

    // in the grid the folded roll has a host of its own, out of reach of H and the layout
    const rollSlots = useMemo(
        () => ({ dock: targets ? (targets.check ?? null) : dockSlot }),
        [targets, dockSlot]
    );

    return (
        <HudSlotContext value={targets?.turn ?? null}>
            <PromptBoundary>
                <SceneSlotsContext value={rollSlots}>
                    <CheckRollDialog />
                </SceneSlotsContext>
            </PromptBoundary>
            {hero &&
                showDock(hero, readOnly) &&
                battle.status === BattleStatus.ACTIVE && (
                    <HeroExtras hero={hero} />
                )}
            {hero &&
                showDock(hero, readOnly) &&
                battle.status === BattleStatus.ACTIVE &&
                (isMyTurn ? (
                    <MyTurnControls
                        key={myTurnKey(hero, battle.currentRound)}
                        hero={hero}
                        dock
                    />
                ) : (
                    current && <DockWaiting name={current.basicInfo.name} />
                ))}
        </HudSlotContext>
    );
}
