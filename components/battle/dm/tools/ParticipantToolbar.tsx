'use client';

import { memo, type ReactNode } from 'react';
import {
    EyeOff,
    Heart,
    LogIn,
    type LucideIcon,
    ShieldAlert,
    Skull,
    Trash2,
} from 'lucide-react';

import { ModuleTools } from './ModuleTools';
import { ToolTile } from './ToolTile';

import { CombatStatus, ParticipantSourceType } from '@/lib/constants/battle';
import {
    type DmParticipantActions,
    type useBattleRules,
    useParticipantRemoval,
} from '@/lib/hooks/battle';
import { useText } from '@/lib/i18n/react/use-text';
import { cn } from '@/lib/utils';
import type { DmToolId } from '@/lib/utils/battle/dm-tools';
import type { BattleParticipant } from '@/types/battle';

interface ParticipantToolbarProps {
    participant: BattleParticipant;
    handlers: DmParticipantActions;
    shown: ReadonlySet<DmToolId>;
    controlled: boolean;
    moduleTools: Parameters<typeof ModuleTools>[0]['tools'];
    hp: {
        label: ReturnType<typeof useBattleRules>['hpLabel'];
        /** The HP toggle of a row; a popover shows the HP editor all the time */
        open?: boolean;
        setOpen(open: boolean): void;
    };
}

// memoised and free of battle contexts: a row re-renders its tiles only for its own participant
export const ParticipantToolbar = memo(function ParticipantToolbar({
    participant,
    handlers,
    shown,
    controlled,
    moduleTools,
    hp,
}: ParticipantToolbarProps) {
    const {
        onTakeControl,
        onToReserve,
        onKill,
        onConditions,
        conditionsEnabled,
    } = handlers;

    const text = useText();

    const removal = useParticipantRemoval(participant, handlers);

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
                hp.open !== undefined && 'pl-[3.25rem] [--hud-cell:36px]'
            )}
        >
            {hp.open !== undefined &&
                tile('pHp', Heart, () => hp.setOpen(!hp.open), {
                    active: hp.open,
                    hint: {
                        name: text(hp.label.chip),
                        hint: text(hp.label.edit.hint),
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
});
