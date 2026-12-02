'use client';

import { useTranslations } from 'next-intl';
import { Dices, RefreshCw, Sparkles, UserPlus } from 'lucide-react';

import type { DmBlockToolsProps } from './blockTypes';
import { ParticipantActions } from './ParticipantActions';
import { ToolTile } from './ToolTile';

import { ReserveGroup } from '@/components/battle/participants/ReservePanel';
import { BattleStatus } from '@/lib/constants/battle';
import {
    type BattlePageDialogs,
    useBattleSceneData,
    type useDmParticipantActions,
} from '@/lib/hooks/battle';
import { visibleTools } from '@/lib/utils/battle/dm-tools';

interface PartyBlockProps extends DmBlockToolsProps {
    dm: ReturnType<typeof useDmParticipantActions>;
    dialogs: Pick<BattlePageDialogs, 'addParticipant'>;
    onOpenCastSpell: () => void;
}

export function PartyBlock({
    mode,
    inUse,
    dm,
    dialogs,
    onOpenCastSpell,
}: PartyBlockProps) {
    const t = useTranslations('battleDm.panel');

    const { battle } = useBattleSceneData();

    const shown = new Set(visibleTools('party', mode, inUse).map((x) => x.id));

    const isActive = battle.status === BattleStatus.ACTIVE;

    const participants = battle.initiativeOrder ?? [];

    return (
        <>
            <div className="flex w-full flex-wrap gap-1">
                {shown.has('addParticipant') && (
                    <ToolTile
                        tool="addParticipant"
                        icon={UserPlus}
                        onClick={dialogs.addParticipant.show}
                    />
                )}
                {shown.has('castSpell') && (
                    <ToolTile
                        tool="castSpell"
                        icon={Sparkles}
                        onClick={onOpenCastSpell}
                    />
                )}
                {shown.has('randomUnits') && isActive && (
                    <ToolTile
                        tool="randomUnits"
                        icon={Dices}
                        disabled={
                            !dm.randomUnits.can || dm.randomUnits.isPending
                        }
                        hint={t('randomUnitsHint')}
                        onClick={dm.randomUnits.run}
                    />
                )}
                {shown.has('refreshSources') && isActive && (
                    <ToolTile
                        tool="refreshSources"
                        icon={RefreshCw}
                        disabled={dm.refreshSources.isPending}
                        onClick={dm.refreshSources.run}
                    />
                )}
            </div>
            <div className="w-full" data-tour="battle.dm-participants">
                {participants.length === 0 ? (
                    <p className="py-2 text-sm text-[var(--hud-muted)] italic">
                        {t('nobody')}
                    </p>
                ) : (
                    participants.map((p) => (
                        <ParticipantActions
                            key={p.basicInfo.id}
                            participant={p}
                            handlers={dm.row}
                            mode={mode}
                            inUse={inUse}
                            layout="row"
                        />
                    ))
                )}
            </div>
            {shown.has('reserve') && (
                <div className="w-full">
                    <ReserveGroup />
                </div>
            )}
        </>
    );
}
