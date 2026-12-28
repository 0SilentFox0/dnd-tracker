'use client';

import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useTranslations } from 'next-intl';

import { ActionDock } from './dock/ActionDock';

import { modeUiOf } from '@/components/battle/modes';
import {
    useBattleRules,
    useBattleSceneData,
    type useMyTurn,
} from '@/lib/hooks/battle';
import { movementOf, reactionAvailable } from '@/lib/utils/battle/view';
import { dockBudgets } from '@/lib/utils/battle/view/dock/dock-status';
import type { BattleParticipant } from '@/types/battle';

interface MyTurnDockProps {
    hero: BattleParticipant;
    my: ReturnType<typeof useMyTurn>;
    slot: HTMLElement;
    grid: ReactNode;
    /** Stands above the dock in the scene slot */
    above: ReactNode;
    /** Stays in sight when the dock is folded */
    pinned: ReactNode;
    children: ReactNode;
}

export function MyTurnDock({
    hero,
    my,
    slot,
    grid,
    above,
    pinned,
    children,
}: MyTurnDockProps) {
    const t = useTranslations('battle.actions');

    const { battle } = useBattleSceneData();

    const { actionEconomy } = useBattleRules();

    const ui = modeUiOf(battle.map);

    const { turn, dialogs } = my;

    const {
        status: { actionUsed, attackLeft, exhausted },
    } = turn;

    const { open, set: setOpen } = dialogs.actions;

    const tDock = useTranslations('battle.dock');

    const notice =
        turn.phase === 'gate'
            ? tDock('checkWaiting')
            : turn.phase === 'acting' && my.zone
              ? tDock('choiceWaiting')
              : undefined;

    return createPortal(
        <>
            {above}
            <ActionDock
                status={{
                    actionUsed: actionUsed && !attackLeft,
                    bonusAvailable: my.dockBonusAvailable,
                    exhausted,
                    reactionAvailable: reactionAvailable(hero, battle.rules),
                    budgets: dockBudgets(hero, battle.rules),
                }}
                economy={actionEconomy}
                move={
                    battle.map && !ui ? movementOf(hero, battle.rules) : undefined
                }
                turn={{ phase: turn.phase, notice, pinned }}
                on={{
                    actions: () => setOpen(true),
                    end: () => void turn.actions.endTurn(),
                }}
                panel={{
                    open,
                    onOpenChange: setOpen,
                    title: t('popoverTitle', {
                        name: hero.basicInfo.name,
                        round: battle.currentRound,
                    }),
                    content: grid,
                }}
            >
                {children}
            </ActionDock>
        </>,
        slot
    );
}
