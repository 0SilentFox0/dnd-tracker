'use client';

import { type ReactNode, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
    Castle,
    Crown,
    EyeOff,
    Heart,
    LogIn,
    type LucideIcon,
    ShieldAlert,
    Skull,
    Trash2,
} from 'lucide-react';

import { HpInline } from './HpInline';
import { ToolTile } from './ToolTile';

import { SideDot } from '@/components/battle/hud';
import { SelectField } from '@/components/ui/select-field';
import { CombatStatus, ParticipantSourceType } from '@/lib/constants/battle';
import {
    type DmParticipantActions,
    useBattleRules,
    useBattleScene,
} from '@/lib/hooks/battle';
import { useConfirm } from '@/lib/hooks/common';
import { hasLegendaryActions } from '@/lib/utils/battle/actions/legendary-options';
import {
    type DmToolId,
    type DmToolsMode,
    visibleTools,
} from '@/lib/utils/battle/dm-tools';
import type { BattleParticipant } from '@/types/battle';

export type DmParticipantRowHandlers = DmParticipantActions;

interface ParticipantActionsProps {
    participant: BattleParticipant;
    handlers: DmParticipantRowHandlers;
    mode: DmToolsMode;
    inUse: ReadonlySet<DmToolId>;
    layout: 'row' | 'popover';
}

export function ParticipantActions({
    participant,
    handlers,
    mode,
    inUse,
    layout,
}: ParticipantActionsProps) {
    const {
        onChangeHp,
        onSetHp,
        onTakeControl,
        onRemove,
        onToReserve,
        onKill,
        onConditions,
        onLegendary,
        onToggleLair,
        conditionsEnabled,
        unitControl,
    } = handlers;

    const t = useTranslations('battleDm.row');

    const tCommon = useTranslations('common.actions');

    const confirm = useConfirm();

    const { dmControl, actions } = useBattleScene();

    const { lair } = useBattleRules();

    const [hpOpen, setHpOpen] = useState(false);

    const shown = new Set(
        visibleTools('party', mode, inUse).map((tool) => tool.id)
    );

    const controlled = dmControl.id === participant.basicInfo.id;

    const name = participant.basicInfo.name;

    const { currentHp, maxHp } = participant.combatStats;

    const hasLair = lair.present(participant);

    const inLair = lair.active(participant);

    const hasLegendary = !!onLegendary && hasLegendaryActions(participant);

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

    const hpInline = layout === 'popover' || hpOpen;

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

    const icons = (
        <div className="flex flex-wrap items-center gap-0.5">
            {layout === 'row' &&
                tile(
                    'pHp',
                    Heart,
                    () =>
                        onSetHp ? setHpOpen(!hpOpen) : onChangeHp(participant),
                    { active: hpOpen }
                )}
            {tile(
                'pControl',
                LogIn,
                () => onTakeControl(controlled ? null : participant),
                { active: controlled }
            )}
            {hasLair &&
                !!onToggleLair &&
                tile('pLair', Castle, () => onToggleLair(participant), {
                    active: inLair,
                })}
            {(hasLegendary || (hasLair && !!onLegendary)) &&
                tile('pLegendary', Crown, () => onLegendary?.(participant))}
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

    const hp = hpInline && onSetHp && (
        <HpInline
            participant={participant}
            pending={actions.updateParticipant.isPending}
            onApply={(value) => onSetHp(participant, value)}
        />
    );

    if (layout === 'popover')
        return (
            <div className="flex flex-col gap-1.5">
                {hp}
                {icons}
            </div>
        );

    return (
        <div className="flex flex-col gap-1 border-b border-white/[.08] py-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <SideDot side={participant.basicInfo.side} />
                <span className="min-w-0 flex-1 basis-24 text-sm font-medium break-words text-[var(--ink)]">
                    {name}
                </span>
                <span className="hud-num text-xs text-[var(--hud-muted)]">
                    {currentHp}/{maxHp}
                </span>
                {icons}
            </div>
            {hp}
            {unitControl?.isAssignable(participant) &&
                shown.has('pControl') && (
                    <label className="flex items-center gap-1.5 pl-5 text-xs text-[var(--hud-muted)]">
                        {t('controls')}
                        <SelectField
                            value={unitControl.valueOf(participant)}
                            options={unitControl.options}
                            onValueChange={(v) =>
                                unitControl.assign(participant, v)
                            }
                            triggerClassName="h-7 w-28 text-xs"
                        />
                    </label>
                )}
        </div>
    );
}
