'use client';

import type { ReactNode } from 'react';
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
import { useBattleRules } from '@/lib/hooks/battle';
import {
    type DmParticipantActions,
    useParticipantRemoval,
} from '@/lib/hooks/battle';
import { useText } from '@/lib/i18n/use-text';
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
        onTakeControl,
        onToReserve,
        onKill,
        onConditions,
        conditionsEnabled,
    } = handlers;

    const { hpLabel } = useBattleRules();

    const text = useText();

    const removal = useParticipantRemoval(participant, handlers);

    const moduleTools = useModuleTools(participant);

    const canKill =
        !!onKill &&
        participant.basicInfo.sourceType === ParticipantSourceType.UNIT &&
        participant.combatStats.status !== CombatStatus.DEAD;

    const tile = (
        id: DmToolId,
        icon: LucideIcon,
        onClick: () => void,
        extra: {
            active?: boolean;
            danger?: boolean;
            hint?: { name: string; hint: string };
        } = {}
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
                tile('pHp', Heart, () => hpToggle.set(!hpToggle.open), {
                    active: hpToggle.open,
                    hint: {
                        name: text(hpLabel.chip),
                        hint: text(hpLabel.edit.hint),
                    },
                })}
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
                tile('pKill', Skull, () => void removal.kill(), {
                    danger: true,
                })}
            {!!onToReserve &&
                tile('pToReserve', EyeOff, () => void removal.toReserve())}
            {tile('pRemove', Trash2, () => void removal.remove(), {
                danger: true,
            })}
        </div>
    );
}
