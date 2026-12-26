'use client';

import { useTranslations } from 'next-intl';

import { ActionGrid } from './ActionGrid';

import { useSystemBattleUi } from '@/components/battle/use-system-battle-ui';
import { HudToggleChip } from '@/components/hud';
import {
    useBattleRules,
    useBattleSceneData,
    useBattleSceneIntents,
    useBattleSceneStatus,
    type useMyTurn,
} from '@/lib/hooks/battle';
import { useUiLayout } from '@/lib/hooks/battle-interface';
import { coreActionsOn } from '@/lib/utils/battle/actions/access';

export function MyTurnActionGrid({
    my,
    actionsOpen,
    withEnd = true,
}: {
    withEnd?: boolean;
    my: ReturnType<typeof useMyTurn>;
    actionsOpen: boolean;
}) {
    const t = useTranslations('battle.actions');

    const { battle, campaignId } = useBattleSceneData();

    const order = useUiLayout(campaignId).layout?.battle?.actions;

    const { anyPending } = useBattleSceneStatus();

    const { intents } = useBattleSceneIntents();

    const { actionEconomy, tested, spells } = useBattleRules();

    const systemUi = useSystemBattleUi();

    const {
        turn,
        attack,
        book,
        quick,
        autoEnd,
        hasMagic,
        hasGear,
        bonusAvailable,
        abilityAvailable,
        freeAbility,
        freeBonus,
        dialogs,
        run,
    } = my;

    const autoEndToggle = (
        <HudToggleChip
            active={autoEnd.value}
            onClick={() => autoEnd.set(!autoEnd.value)}
            title={t('autoEndHint')}
        >
            {t('autoEnd')}
        </HudToggleChip>
    );

    const actionGrid = (
        <ActionGrid
            order={order}
            turn={turn}
            channelLabel={systemUi.ChannelLabel && <systemUi.ChannelLabel />}
            gateLabel={
                systemUi.turnStart && (
                    <systemUi.turnStart.Label outcome={turn.gateResult} />
                )
            }
            pending={anyPending}
            hotkeys={{
                enabled: actionsOpen && !intents.mapAim && !intents.mapPick,
                close: () => dialogs.actions.set(false),
            }}
            available={{
                channel: !!systemUi.ChannelDialog && tested && hasMagic,
                magic: hasMagic,
                magicTile: spells,
                bonus: bonusAvailable,
                bonusTile: actionEconomy.bonusAction,
                ability: abilityAvailable,
                freeAbility,
                freeBonus,
                core: coreActionsOn(battle.rules),
                gear: hasGear,
                endTurn: withEnd,
            }}
            actions={{
                channel: () => run(() => dialogs.channel.set(true)),
                attack: () => run(() => quick.begin()),
                attackWizard: () => run(() => attack.actions.open()),
                magic: () => run(() => book.actions.open()),
                bonus: () => run(() => dialogs.bonus.set(true)),
                ability: () => run(() => dialogs.ability.set(true)),
                core: () => run(() => dialogs.core.set(true)),
                gear: () => run(() => dialogs.gear.set(true)),
                strikeAndReturn: () => run(() => turn.strikeAndReturn.run()),
            }}
        />
    );

    return (
        <>
            {actionGrid}
            <div className="mt-2 flex">{autoEndToggle}</div>
        </>
    );
}
