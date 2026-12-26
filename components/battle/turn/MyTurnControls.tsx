'use client';

import { MyTurnActionGrid } from './MyTurnActionGrid';
import { MyTurnDialogs } from './MyTurnDialogs';
import { MyTurnDock } from './MyTurnDock';
import { TurnCountdown } from './TurnCountdown';
import { TurnMapControls } from './TurnMapControls';
import { TurnRestrictionNotice } from './TurnRestrictionNotice';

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
import type { BattleParticipant } from '@/types/battle';

/** dock: portals the action dock into the scene slot; the wizards stay owned here. */
export function MyTurnControls({
    hero,
    dock,
}: {
    hero: BattleParticipant;
    dock?: boolean;
}) {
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

    const grid = (
        <MyTurnActionGrid
            my={my}
            actionsOpen={dialogs.actions.open}
            withEnd={!dockSlot}
        />
    );

    const gatePanel = turn.phase === 'gate' && systemUi.turnStart && (
        <systemUi.turnStart.Panel hero={hero} gate={turn.gate} />
    );

    const restrictions = turn.phase !== 'gate' && (
        <TurnRestrictionNotice key="restrictions" lines={turn.restrictions} />
    );

    const zonePicker = turn.phase === 'acting' && zone && (
        <div className="pt-3">
            <AuraZonePicker step={zone} />
        </div>
    );

    const modeControls = turn.phase !== 'gate' && (
        <TurnMapControls
            key="mode"
            hero={hero}
            acting={turn.phase === 'acting'}
        />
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

    const quickCard = quick.open && <QuickAttackCard quick={quick} />;

    const dockView = dockSlot ? (
        <MyTurnDock
            hero={hero}
            my={my}
            slot={dockSlot}
            grid={grid}
            above={quickCard}
            pinned={[restrictions, modeControls]}
        >
            {gatePanel}
            {restrictions}
            {zonePicker}
            {modeControls}
            {countdown}
        </MyTurnDock>
    ) : null;

    return (
        <>
            {dock ? dockView : full}
            {!dock && countdown}
            {!(dock && dockSlot) && quickCard}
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
