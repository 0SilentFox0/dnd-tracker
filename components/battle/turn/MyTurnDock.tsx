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
import type { BattleParticipant } from '@/types/battle';

interface MyTurnDockProps {
    hero: BattleParticipant;
    my: ReturnType<typeof useMyTurn>;
    slot: HTMLElement;
    grid: ReactNode;
    children: ReactNode;
}

export function MyTurnDock({
    hero,
    my,
    slot,
    grid,
    children,
}: MyTurnDockProps) {
    const t = useTranslations('battle.actions');

    const { battle } = useBattleSceneData();

    const { actionEconomy } = useBattleRules();

    const ui = modeUiOf(battle.map);

    const { turn, dialogs } = my;

    const {
        status: { actionUsed, attackLeft, bonusAvailable, bonusSpellReady, exhausted },
    } = turn;

    const { open, set: setOpen } = dialogs.actions;

    return createPortal(
        <ActionDock
            status={{
                actionUsed: actionUsed && !attackLeft,
                bonusAvailable:
                    bonusAvailable &&
                    (my.bonusAvailable || my.hasGear || bonusSpellReady),
                exhausted,
                reactionAvailable: reactionAvailable(hero),
            }}
            economy={actionEconomy}
            move={
                battle.map && !ui ? movementOf(hero, battle.rules) : undefined
            }
            phase={turn.phase}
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
        </ActionDock>,
        slot
    );
}
