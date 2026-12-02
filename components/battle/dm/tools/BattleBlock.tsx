'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
    ChevronsDown,
    ChevronsUp,
    ClipboardList,
    Dices,
    ListOrdered,
    RotateCcw,
    Trophy,
} from 'lucide-react';

import type { DmBlockToolsProps } from './blockTypes';
import { ToolTile } from './ToolTile';

import { HudButton } from '@/components/hud';
import { BattleStatus } from '@/lib/constants/battle';
import {
    useBattleRules,
    useBattleSceneActions,
    useBattleSceneData,
    type useDmParticipantActions,
} from '@/lib/hooks/battle';
import { reopenPlanItems, useBattlePlan } from '@/lib/hooks/battles';
import { isLiveScalable } from '@/lib/utils/battle/balance/live-scale';
import { visibleTools } from '@/lib/utils/battle/dm-tools';

const CONFIRM_MS = 4000;

interface BattleBlockProps extends DmBlockToolsProps {
    initiative: ReturnType<typeof useDmParticipantActions>['initiative'];
    onComplete?: () => void;
    onOpenPlan: () => void;
}

export function BattleBlock({
    mode,
    inUse,
    initiative,
    onComplete,
    onOpenPlan,
}: BattleBlockProps) {
    const t = useTranslations('battleDm');

    const { battle } = useBattleSceneData();

    const { actions } = useBattleSceneActions();

    const { hpTerm } = useBattleRules();

    const { pending: planPending } = useBattlePlan(
        battle.campaignId,
        battle.id
    );

    const [confirming, setConfirming] = useState(false);

    useEffect(() => {
        if (!confirming) return;

        const timer = setTimeout(() => setConfirming(false), CONFIRM_MS);

        return () => clearTimeout(timer);
    }, [confirming]);

    const shown = new Set(visibleTools('battle', mode, inUse).map((x) => x.id));

    const isActive = battle.status === BattleStatus.ACTIVE;

    const participants = battle.initiativeOrder ?? [];

    const canScale = isActive && participants.some(isLiveScalable);

    const wounds = hpTerm === 'wounds';

    return (
        <>
            {shown.has('rollInitiative') && isActive && (
                <ToolTile
                    tool="rollInitiative"
                    icon={Dices}
                    data-tour="battle.initiative-roll"
                    disabled={initiative.isRolling}
                    onClick={initiative.roll}
                />
            )}
            {shown.has('completeBattle') && isActive && (
                <ToolTile
                    tool="completeBattle"
                    icon={Trophy}
                    onClick={() =>
                        onComplete ? onComplete() : actions.complete.mutate({})
                    }
                />
            )}
            {shown.has('battlePlan') && (
                <ToolTile
                    tool="battlePlan"
                    icon={ClipboardList}
                    badge={planPending.length}
                    onClick={onOpenPlan}
                />
            )}
            {shown.has('battlePlanPending') && planPending.length > 0 && (
                <ToolTile
                    tool="battlePlanPending"
                    icon={ClipboardList}
                    badge={planPending.length}
                    onClick={() => reopenPlanItems(battle.id)}
                />
            )}
            {shown.has('reorderInitiative') && isActive && (
                <ToolTile
                    tool="reorderInitiative"
                    icon={ListOrdered}
                    onClick={initiative.openOrder}
                />
            )}
            {shown.has('buffEnemies') && canScale && (
                <ToolTile
                    tool="buffEnemies"
                    icon={ChevronsUp}
                    danger
                    hint={t(wounds ? 'panel.buffHintWounds' : 'panel.buffHint')}
                    onClick={() =>
                        actions.scaleUnits.mutate({ direction: 'buff' })
                    }
                />
            )}
            {shown.has('debuffEnemies') && canScale && (
                <ToolTile
                    tool="debuffEnemies"
                    icon={ChevronsDown}
                    hint={t(
                        wounds ? 'panel.debuffHintWounds' : 'panel.debuffHint'
                    )}
                    onClick={() =>
                        actions.scaleUnits.mutate({ direction: 'debuff' })
                    }
                />
            )}
            {shown.has('resetBattle') &&
                (confirming ? (
                    <div data-tour="battle.reset" className="flex flex-1 gap-1">
                        <HudButton
                            className="min-h-9 flex-1 rounded-lg bg-hud-danger/20 px-2 text-sm text-hud-danger"
                            onClick={() => {
                                setConfirming(false);
                                actions.reset.mutate({});
                            }}
                        >
                            {t('drawer.confirm')}
                        </HudButton>
                        <HudButton
                            className="min-h-9 flex-1 rounded-lg px-2 text-sm"
                            onClick={() => setConfirming(false)}
                        >
                            {t('drawer.cancel')}
                        </HudButton>
                    </div>
                ) : (
                    <ToolTile
                        tool="resetBattle"
                        icon={RotateCcw}
                        danger
                        data-tour="battle.reset"
                        onClick={() => setConfirming(true)}
                    />
                ))}
        </>
    );
}
