'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import {
    EyeOff,
    Heart,
    LogIn,
    type LucideIcon,
    ShieldAlert,
    Skull,
    Trash2,
} from 'lucide-react';

import { ModuleTools, useModuleTools } from './ModuleTools';
import { ToolTile } from './ToolTile';

import { CombatStatus, ParticipantSourceType } from '@/lib/constants/battle';
import type { DmParticipantActions } from '@/lib/hooks/battle';
import { useConfirm } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import type { DmToolId } from '@/lib/utils/battle/dm-tools';
import type { BattleParticipant } from '@/types/battle';

interface ParticipantToolbarProps {
    participant: BattleParticipant;
    handlers: DmParticipantActions;
    shown: ReadonlySet<DmToolId>;
    controlled: boolean;
    /** The HP toggle of a row; a popover shows the HP editor all the time */
    hpToggle?: { open: boolean; set(open: boolean): void };
}

export function ParticipantToolbar({
    participant,
    handlers,
    shown,
    controlled,
    hpToggle,
}: ParticipantToolbarProps) {
    const {
        onChangeHp,
        onSetHp,
        onTakeControl,
        onRemove,
        onToReserve,
        onKill,
        onConditions,
        conditionsEnabled,
    } = handlers;

    const t = useTranslations('battleDm.row');

    const tCommon = useTranslations('common.actions');

    const confirm = useConfirm();

    const moduleTools = useModuleTools(participant);

    const name = participant.basicInfo.name;

    const canKill =
        !!onKill &&
        participant.basicInfo.sourceType === ParticipantSourceType.UNIT &&
        participant.combatStats.status !== CombatStatus.DEAD;

    const ask = async (
        title: string,
        confirmLabel: string,
        destructive: boolean,
        run: () => void
    ) => {
        if (await confirm({ title, confirmLabel, destructive })) run();
    };

    const tile = (
        id: DmToolId,
        icon: LucideIcon,
        onClick: () => void,
        extra: { active?: boolean; danger?: boolean } = {}
    ): ReactNode =>
        shown.has(id) && (
            <ToolTile
                key={id}
                tool={id}
                icon={icon}
                compact
                onClick={onClick}
                {...extra}
            />
        );

    return (
        <div
            className={cn(
                'flex flex-wrap items-center gap-0.5',
                hpToggle && 'pl-[3.25rem] [--hud-cell:36px]'
            )}
        >
            {hpToggle &&
                tile(
                    'pHp',
                    Heart,
                    () =>
                        onSetHp
                            ? hpToggle.set(!hpToggle.open)
                            : onChangeHp(participant),
                    { active: hpToggle.open }
                )}
            {tile(
                'pControl',
                LogIn,
                () => onTakeControl(controlled ? null : participant),
                { active: controlled }
            )}
            <ModuleTools
                tools={moduleTools}
                participant={participant}
                handlers={handlers}
            />
            {!!onConditions &&
                conditionsEnabled &&
                tile('pConditions', ShieldAlert, () =>
                    onConditions(participant)
                )}
            {canKill &&
                tile(
                    'pKill',
                    Skull,
                    () =>
                        void ask(
                            t('killConfirm', { name }),
                            t('kill'),
                            true,
                            () => onKill(participant)
                        ),
                    { danger: true }
                )}
            {!!onToReserve &&
                tile(
                    'pToReserve',
                    EyeOff,
                    () =>
                        void ask(
                            t('toReserveConfirm', { name }),
                            t('toReserve'),
                            false,
                            () => onToReserve(participant)
                        )
                )}
            {tile(
                'pRemove',
                Trash2,
                () =>
                    void ask(
                        t('removeConfirm', { name }),
                        tCommon('delete'),
                        true,
                        () => onRemove(participant)
                    ),
                { danger: true }
            )}
        </div>
    );
}
