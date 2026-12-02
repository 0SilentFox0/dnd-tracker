'use client';

import { createPortal } from 'react-dom';
import { useTranslations } from 'next-intl';

import { ActionDock } from './dock/ActionDock';
import { MyTurnActionGrid } from './MyTurnActionGrid';
import { MyTurnDialogs } from './MyTurnDialogs';
import { TurnCountdown } from './TurnCountdown';
import { TurnRestrictionNotice } from './TurnRestrictionNotice';

import { modeUiOf } from '@/components/battle/modes';
import { useSceneSlot } from '@/components/battle/scene/layout/SceneSlots';
import { useSystemBattleUi } from '@/components/battle/use-system-battle-ui';
import { AuraZonePicker } from '@/components/battle/wizards/AuraZonePicker';
import { QuickAttackCard } from '@/components/battle/wizards/QuickAttackCard';
import {
    useBattleRules,
    useBattleSceneData,
    useMyTurn,
} from '@/lib/hooks/battle';
import { coreActionsOn } from '@/lib/utils/battle/actions/access';
import { COUNTDOWN_SECONDS } from '@/lib/utils/battle/flows';
import { movementOf, reactionAvailable } from '@/lib/utils/battle/view';
import type { BattleParticipant } from '@/types/battle';

/** dock: portals the action dock into the scene slot; the wizards stay owned here. */
export function MyTurnControls({
    hero,
    dock,
}: {
    hero: BattleParticipant;
    dock?: boolean;
}) {
    const t = useTranslations('battle.actions');

    const { battle } = useBattleSceneData();

    const { actionEconomy, tested } = useBattleRules();

    const systemUi = useSystemBattleUi();

    const my = useMyTurn(hero, !!systemUi.RollBody);

    const {
        turn,
        attack,
        book,
        quick,
        zone,
        autoEnd: { set: setAutoEnd },
        hasGear,
        dialogs,
    } = my;

    const dockSlot = useSceneSlot('dock');

    const {
        phase,
        status: { actionUsed, attackLeft },
    } = turn;

    const round = battle.currentRound;

    const ui = modeUiOf(battle.map);

    const { actions: actionsDialog } = dialogs;

    const actionsOpen = actionsDialog.open;

    const setActionsOpen = actionsDialog.set;

    const grid = <MyTurnActionGrid my={my} actionsOpen={actionsOpen} />;

    const gatePanel = turn.phase === 'gate' && systemUi.turnStart && (
        <systemUi.turnStart.Panel hero={hero} gate={turn.gate} />
    );

    const restrictions = turn.phase !== 'gate' && (
        <TurnRestrictionNotice lines={turn.restrictions} />
    );

    const zonePicker = turn.phase === 'acting' && zone && (
        <div className="pt-3">
            <AuraZonePicker step={zone} />
        </div>
    );

    const modeControls = turn.phase === 'acting' && ui?.TurnControls && (
        <ui.TurnControls hero={hero} />
    );

    const countdown = turn.phase === 'countdown' && (
        <TurnCountdown
            seconds={COUNTDOWN_SECONDS}
            onElapsed={() => void turn.actions.endTurn()}
            onStay={turn.actions.stay}
            onDisable={() => {
                setAutoEnd(false);
                turn.actions.stay();
            }}
        />
    );

    const full = (
        <>
            {gatePanel}
            {restrictions}
            {zonePicker}
            {(turn.phase === 'acting' || turn.phase === 'countdown') && grid}
            {modeControls}
        </>
    );

    const dockView = dockSlot
        ? createPortal(
              <ActionDock
                  status={{
                      actionUsed: actionUsed && !attackLeft,
                      bonusAvailable: turn.status.bonusAvailable,
                      reactionAvailable: reactionAvailable(hero),
                  }}
                  economy={actionEconomy}
                  move={
                      battle.map && !ui
                          ? movementOf(hero, battle.rules)
                          : undefined
                  }
                  phase={phase}
                  on={{
                      actions: () => setActionsOpen(true),
                      end: () => void turn.actions.endTurn(),
                  }}
                  panel={{
                      open: actionsOpen,
                      onOpenChange: setActionsOpen,
                      title: t('popoverTitle', {
                          name: hero.basicInfo.name,
                          round,
                      }),
                      content: grid,
                  }}
              >
                  {gatePanel}
                  {restrictions}
                  {zonePicker}
                  {modeControls}
                  {countdown}
              </ActionDock>,
              dockSlot
          )
        : null;

    return (
        <>
            {dock ? dockView : full}
            {!dock && countdown}
            {quick.open &&
                (dockSlot ? (
                    createPortal(<QuickAttackCard quick={quick} />, dockSlot)
                ) : (
                    <QuickAttackCard quick={quick} />
                ))}
            <MyTurnDialogs
                hero={hero}
                wizards={{ attack, book }}
                dialogs={dialogs}
                onDone={turn.actions.afterAction}
                gates={{
                    channel: tested && !!systemUi.ChannelDialog,
                    gear: hasGear,
                    bonus: actionEconomy.bonusAction,
                    core: coreActionsOn(battle.rules),
                }}
            />
        </>
    );
}
